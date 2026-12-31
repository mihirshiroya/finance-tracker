package com.financetracker.identity;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(IdentityTests.TestMail.class)
class IdentityTests {
    @LocalServerPort int port;
    @Autowired Mailbox mailbox;

    @TestConfiguration(proxyBeanMethods = false)
    static class TestMail {
        @Bean Mailbox mailbox() { return new Mailbox(); }
    }

    static class Mailbox extends JavaMailSenderImpl {
        private final LinkedBlockingQueue<SimpleMailMessage> sent = new LinkedBlockingQueue<>();

        @Override
        public void send(SimpleMailMessage message) {
            sent.add(message);
        }

        String code(String email) throws InterruptedException {
            var message = sent.poll(10, TimeUnit.SECONDS);
            assertThat(message).isNotNull();
            assertThat(message.getTo()).containsExactly(email);
            return message.getText().split("\n")[2];
        }
    }

    @Test
    void separatesProfilesAndPreventsRevokingSomeoneElsesDevice() throws Exception {
        var first = new Browser();
        var second = new Browser();
        first.signUp();
        second.signUp();
        first.request("PUT", "/me", Map.of("currency", "JPY", "timeZone", "Asia/Tokyo", "theme", "dark"), 200);
        assertThat(first.get("/me").get("currency").asString()).isEqualTo("JPY");
        assertThat(second.get("/me").get("currency").asString()).isEqualTo("USD");
        assertThat(second.get("/me").get("email").asString()).isEqualTo(second.email);
        var devices = first.get("/sessions");
        assertThat(devices.size()).isOne();
        assertThat(devices.get(0).get("current").asBoolean()).isTrue();
        var path = "/sessions/" + devices.get(0).get("id").asString();
        second.request("DELETE", path, Map.of(), 404);
        first.get("/me");
        first.request("DELETE", path, Map.of(), 204);
        first.request("GET", "/me", null, 401);
        second.request("DELETE", "/sessions", Map.of(), 204);
        second.request("GET", "/me", null, 401);
    }

    @Test
    void recoveryRequiresOneTimeCodeAndRevokesOldSessions() throws Exception {
        var browser = new Browser();
        browser.signUp();
        browser.post("/auth/register", browser.credentials, 204);
        browser.post("/auth/forgot", Map.of("email", "absent@example.org"), 204);
        browser.post("/auth/forgot", Map.of("email", browser.email), 204);
        var password = UUID.randomUUID().toString();
        var reset = Map.of("token", mailbox.code(browser.email), "password", password);
        browser.post("/auth/reset", reset, 204);
        browser.request("GET", "/me", null, 401);
        browser.post("/auth/reset", reset, 400);
        browser.post("/auth/login", browser.credentials, 401);
        browser.post("/auth/login", Map.of("email", browser.email, "password", password), 204);
        browser.get("/me");
        browser.post("/auth/logout", Map.of(), 204);
        browser.request("GET", "/me", null, 401);
    }

    private class Browser {
        private final HttpClient client = HttpClient.newHttpClient();
        private final JsonMapper mapper = JsonMapper.builder().build();
        private final String email = UUID.randomUUID() + "@example.org";
        private final Map<String, String> credentials = Map.of("email", email, "password", UUID.randomUUID().toString());
        private String cookie;

        void signUp() throws Exception {
            post("/auth/register", credentials, 204);
            post("/auth/login", credentials, 401);
            var code = Map.of("token", mailbox.code(email));
            post("/auth/verify", code, 204);
            post("/auth/verify", code, 400);
            post("/auth/login", credentials, 204);
        }

        void post(String path, Map<String, String> data, int status) throws Exception {
            request("POST", path, data, status);
        }

        JsonNode get(String path) throws Exception { return request("GET", path, null, 200); }

        JsonNode request(String method, String path, Map<String, String> data, int status) throws Exception {
            var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path));
            if (data != null) {
                builder.header("X-CSRF-TOKEN", get("/auth/csrf").get("token").asString());
                builder.header("Content-Type", "application/json");
                builder.method(method, HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(data)));
            }
            if (cookie != null) builder.header("Cookie", cookie);
            var response = client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            for (var value : response.headers().allValues("Set-Cookie")) {
                if (value.startsWith("SESSION=")) cookie = value.split(";")[0];
            }
            assertThat(response.statusCode()).as(method + " " + path).isEqualTo(status);
            return response.body().isBlank() ? null : mapper.readTree(response.body());
        }
    }
}
