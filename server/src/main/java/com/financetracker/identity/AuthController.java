package com.financetracker.identity;

import java.util.Locale;
import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {
    private final IdentityService identities;
    private final DaoAuthenticationProvider provider;

    AuthController(IdentityService identities, UserDetailsService users, PasswordEncoder passwords) {
        this.identities = identities;
        this.provider = new DaoAuthenticationProvider(users);
        provider.setPasswordEncoder(passwords);
        provider.setForcePrincipalAsString(true);
    }

    record Credentials(@NotBlank @Email @Size(max = 254) String email,
                       @NotBlank @Size(max = 72) String password) {}
    record Address(@NotBlank @Email @Size(max = 254) String email) {}
    record Code(@NotBlank @Size(max = 128) String token) {}
    record Reset(@NotBlank @Size(max = 128) String token, @NotBlank @Size(max = 72) String password) {}

    @GetMapping("/csrf")
    Map<String, String> csrf(CsrfToken token) {
        return Map.of("token", token.getToken());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void register(@Valid @RequestBody Credentials credentials) {
        identities.register(credentials.email().toLowerCase(Locale.ROOT), credentials.password());
    }

    @PostMapping("/verify")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void verify(@Valid @RequestBody Code code) {
        identities.verify(code.token());
    }

    @PostMapping("/forgot")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void forgot(@Valid @RequestBody Address address) {
        identities.forgot(address.email().toLowerCase(Locale.ROOT));
    }

    @PostMapping("/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reset(@Valid @RequestBody Reset reset) {
        identities.reset(reset.token(), reset.password());
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void login(@Valid @RequestBody Credentials credentials, HttpServletRequest request, HttpServletResponse response) {
        try {
            var authentication = provider.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(
                    credentials.email().toLowerCase(Locale.ROOT), credentials.password()));
            request.getSession().invalidate();
            var context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(authentication);
            SecurityContextHolder.setContext(context);
            new HttpSessionSecurityContextRepository().saveContext(context, request, response);
        } catch (AuthenticationException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request, HttpServletResponse response, Authentication authentication) {
        new SecurityContextLogoutHandler().logout(request, response, authentication);
    }
}
