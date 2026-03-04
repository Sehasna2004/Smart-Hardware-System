package com.athukorala.backend.repository;

import com.athukorala.backend.model.User; // Import the class that was "missing"
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
}