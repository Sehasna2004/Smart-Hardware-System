package com.athukorala.backend.model;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Data
@Table(name = "product")
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String description;
    private Double price;
    private Integer stockQuantity;

    @Column(name = "image_url")
    private String imageUrl;

    // Fixes "Cannot resolve method getIsActive"
    @Column(name = "is_active")
    private Boolean isActive = true;
}