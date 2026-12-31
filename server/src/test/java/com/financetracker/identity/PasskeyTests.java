package com.financetracker.identity;

import java.net.URI;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.web.webauthn.api.UserVerificationRequirement;
import org.springframework.security.web.webauthn.management.ImmutablePublicKeyCredentialRequestOptionsRequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class PasskeyTests {
    @Test
    void rejectsHttpOutsideLocalhostAndNonOriginUrls() {
        for (String origin : new String[] {"http://example.org", "https://example.org/app", "https://example.org?a=b"}) {
            assertThatIllegalArgumentException().isThrownBy(() -> new PasskeyConfiguration(URI.create(origin)));
        }
    }

    @Test
    void anonymousLoginRequiresUserVerificationAndDoesNotRevealEnrolledCredentials() {
        var config = new PasskeyConfiguration(URI.create("https://finance.example.org:8443"));
        var db = new JdbcTemplate();
        var rp = config.passkeyOperations(config.passkeyUsers(db), config.passkeyCredentials(db));
        var request = new ImmutablePublicKeyCredentialRequestOptionsRequest(null);
        var options = rp.createCredentialRequestOptions(request);
        assertThat(options.getRpId()).isEqualTo("finance.example.org");
        assertThat(options.getUserVerification()).isEqualTo(UserVerificationRequirement.REQUIRED);
        assertThat(options.getAllowCredentials()).isEmpty();
        assertThat(options.getChallenge()).isNotEqualTo(rp.createCredentialRequestOptions(request).getChallenge());
    }
}
