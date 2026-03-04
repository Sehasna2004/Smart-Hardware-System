package com.athukorala.backend.controller;

import com.athukorala.backend.model.Product;
import com.athukorala.backend.repository.ProductRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/products")
// UPDATED: Added port 3001 to the allowed list
@CrossOrigin(origins = {"http://localhost:3000", "http://localhost:3001"})
public class ProductController {

    @Autowired
    private ProductRepository productRepository;

    @GetMapping
    public List<Product> getAllProducts() {
        // This will now include the imageUrl field automatically
        // because we updated the Product model.
        return productRepository.findAll();
    }
}