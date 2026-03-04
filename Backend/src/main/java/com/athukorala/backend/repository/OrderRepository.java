package com.athukorala.backend.repository;

import com.athukorala.backend.model.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    // Crucial for the history view to fetch data for specific users
    List<Order> findByUserId(Long userId);
}