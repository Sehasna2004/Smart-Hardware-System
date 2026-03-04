package com.athukorala.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.util.List;
import java.time.LocalDateTime;

@Entity
@Data
@Table(name = "orders")
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_id")
    private Long orderId;

    @Column(name = "user_id")
    private Long userId = 1L; // Default to Guest

    @Column(columnDefinition = "TEXT")
    private String address;

    @Column(columnDefinition = "TEXT")
    private String notes;

    private Double finalAmount;
    private String orderStatus;
    private String paymentStatus;
    private String transactionId;

    @Column(name = "payment_method")
    private String paymentMethod = "COD";

    private String promoCode;
    private Double discountAmount = 0.0;

    private LocalDateTime createdAt = LocalDateTime.now();

    // The critical fix for the "order_id doesn't have a default value" error
    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", referencedColumnName = "order_id", nullable = false)
    private List<OrderItem> items;
}