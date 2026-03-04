package com.athukorala.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

@Entity
@Data
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "order_items") // Matches the clean SQL table name exactly
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id")
    private Long productId;

    private Integer quantity;

    private Double price;

    /**
     * Note: The 'order_id' column is managed by the @JoinColumn
     * defined in the Order.java parent entity.
     * You do not need a separate field for orderId here.
     */
}