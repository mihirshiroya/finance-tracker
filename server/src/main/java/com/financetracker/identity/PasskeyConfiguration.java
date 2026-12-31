package com.financetracker.identity;

import java.net.URI;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.config.ObjectPostProcessor;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.webauthn.api.AuthenticatorSelectionCriteria;
import org.springframework.security.web.webauthn.api.PublicKeyCredentialRpEntity;
import org.springframework.security.web.webauthn.api.ResidentKeyRequirement;
import org.springframework.security.web.webauthn.api.UserVerificationRequirement;
import org.springframework.security.web.webauthn.authentication.WebAuthnAuthenticationFilter;
import org.springframework.security.web.webauthn.management.JdbcPublicKeyCredentialUserEntityRepository;
import org.springframework.security.web.webauthn.management.JdbcUserCredentialRepository;
import org.springframework.security.web.webauthn.management.Webauthn4JRelyingPartyOperations;

@Configuration(proxyBeanMethods = false)
public class PasskeyConfiguration {
    private final URI origin;

    public PasskeyConfiguration(@Value("${app.origin:http://localhost:5173}") URI origin) {
        if (origin.getHost() == null || origin.getUserInfo() != null || !origin.getPath().isEmpty()
                || origin.getQuery() != null || origin.getFragment() != null
                || !("https".equals(origin.getScheme())
                    || ("http".equals(origin.getScheme()) && "localhost".equals(origin.getHost())))) {
            throw new IllegalArgumentException("app.origin must be an HTTPS origin or http://localhost with optional port");
        }
        this.origin = origin;
    }

    @Bean
    JdbcPublicKeyCredentialUserEntityRepository passkeyUsers(JdbcTemplate jdbc) {
        return new JdbcPublicKeyCredentialUserEntityRepository(jdbc);
    }

    @Bean
    JdbcUserCredentialRepository passkeyCredentials(JdbcTemplate jdbc) {
        return new JdbcUserCredentialRepository(jdbc);
    }

    @Bean
    Webauthn4JRelyingPartyOperations passkeyOperations(JdbcPublicKeyCredentialUserEntityRepository users,
                                                     JdbcUserCredentialRepository credentials) {
        var rp = PublicKeyCredentialRpEntity.builder().id(origin.getHost()).name("Finance Tracker").build();
        var operations = new Webauthn4JRelyingPartyOperations(users, credentials, rp, Set.of(origin.toString()));
        operations.setCustomizeCreationOptions(options -> options.authenticatorSelection(
                AuthenticatorSelectionCriteria.builder()
                        .residentKey(ResidentKeyRequirement.REQUIRED)
                        .userVerification(UserVerificationRequirement.REQUIRED).build()));
        operations.setCustomizeRequestOptions(options -> options.userVerification(UserVerificationRequirement.REQUIRED));
        return operations;
    }

    public void configure(HttpSecurity http) throws Exception {
        http.webAuthn(web -> web.disableDefaultRegistrationPage(true)
                .withObjectPostProcessor(new ObjectPostProcessor<WebAuthnAuthenticationFilter>() {
                    @Override
                    public <F extends WebAuthnAuthenticationFilter> F postProcess(F filter) {
                        // WebAuthn starts the challenge in an anonymous HTTP session.
                        filter.setSessionAuthenticationStrategy(new ChangeSessionIdAuthenticationStrategy());
                        return filter;
                    }
                }));
    }
}
