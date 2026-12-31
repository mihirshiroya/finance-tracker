package com.financetracker;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class FoundationTests {
    private final HttpClient client = HttpClient.newHttpClient();

    @LocalServerPort
    int port;

    @Test
    void appliesMigrationsOnPostgres(@Autowired JdbcClient db) {
        assertThat(db.sql("SELECT current_setting('server_version_num')::integer")
                .query(Integer.class).single()).isGreaterThanOrEqualTo(180000);
        assertThat(db.sql("SELECT success FROM flyway_schema_history WHERE version = '1'")
                .query(Boolean.class).single()).isTrue();
    }

    @Test
    void statusIsPublicAndContainsOnlyTheReadinessSignal() throws Exception {
        var response = client.send(request("/api/v1/status").GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo("{\"status\":\"ok\"}");
    }

    @Test
    void privateRoutesRequireAuthenticationAndCsrf() throws Exception {
        var read = request("/api/v1/accounts").GET().build();
        var write = request("/api/v1/accounts").POST(HttpRequest.BodyPublishers.noBody()).build();
        assertThat(client.send(read, HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(401);
        assertThat(client.send(write, HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(403);
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
    }
}
