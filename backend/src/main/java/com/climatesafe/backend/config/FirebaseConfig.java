package com.climatesafe.backend.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.cloud.firestore.Firestore;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.cloud.FirestoreClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;

import javax.annotation.PostConstruct;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

@Configuration
public class FirebaseConfig {

    // Optional override: absolute path to the service-account key.
    // Default: src/main/resources/firebase-config.json on the classpath.
    private static final String PATH_ENV = "FIREBASE_CONFIG_PATH";
    private static final String CLASSPATH_FILE = "firebase-config.json";

    private static final String HOW_TO_FIX =
            " Download a service-account key from Firebase Console > Project settings > "
            + "Service accounts > Generate new private key, and save it as "
            + "backend/src/main/resources/" + CLASSPATH_FILE
            + " (or set " + PATH_ENV + " to its full path).";

    @PostConstruct
    public void initFirebase() {
        if (!FirebaseApp.getApps().isEmpty()) return;

        byte[] key = readKey();
        // Never log the file's contents: only check its shape.
        String text = new String(key, StandardCharsets.UTF_8).trim();
        if (!text.startsWith("{") || !text.contains("\"service_account\"")) {
            throw new IllegalStateException(
                    "Firebase credentials file is not a service-account key "
                    + "(a web-app config with apiKey/authDomain will not work here)." + HOW_TO_FIX);
        }

        try (InputStream in = new ByteArrayInputStream(key)) {
            FirebaseOptions options = FirebaseOptions.builder()
                    .setCredentials(GoogleCredentials.fromStream(in))
                    .build();
            FirebaseApp.initializeApp(options);
            System.out.println("✅ Firebase initialized successfully!");
        } catch (IOException e) {
            throw new IllegalStateException(
                    "Firebase credentials could not be parsed: " + e.getClass().getSimpleName() + "." + HOW_TO_FIX, e);
        }
    }

    private byte[] readKey() {
        String override = System.getenv(PATH_ENV);
        try {
            if (override != null && !override.isBlank()) {
                return Files.readAllBytes(Path.of(override.trim()));
            }
            try (InputStream in = new ClassPathResource(CLASSPATH_FILE).getInputStream()) {
                return in.readAllBytes();
            }
        } catch (IOException e) {
            throw new IllegalStateException("Firebase credentials file not found." + HOW_TO_FIX, e);
        }
    }

    @Bean
    public Firestore firestore() {
        return FirestoreClient.getFirestore();
    }
}
