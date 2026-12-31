package com.financetracker.identity;

import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

record CodeDelivery(String email, String purpose, String token) {
    @Override public String toString() { return "CodeDelivery[redacted]"; }
}

@Component
class CodeMailer {
    private final JavaMailSender sender;
    private final String from;

    CodeMailer(JavaMailSender sender, @Value("${app.mail-from:finance@localhost}") String from) {
        this.sender = sender;
        this.from = from;
    }

    @Async
    @TransactionalEventListener
    public void deliver(CodeDelivery code) {
        var message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(code.email());
        message.setSubject(code.purpose().equals("verify") ? "Verify your email" : "Reset your password");
        message.setText("Your Finance Tracker code expires in 30 minutes:\n\n" + code.token()
                + "\n\nIf you did not request this, ignore this message.");
        try {
            sender.send(message);
        } catch (MailException e) {
            LoggerFactory.getLogger(CodeMailer.class).error("Code delivery failed");
        }
    }
}
