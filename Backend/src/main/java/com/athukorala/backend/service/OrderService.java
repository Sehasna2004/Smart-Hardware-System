package com.athukorala.backend.service;

import com.athukorala.backend.model.*;
import com.athukorala.backend.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service
public class OrderService {
    @Autowired private OrderRepository orderRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private TransactionRepository transactionRepository;

    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }

    public List<Order> getUserOrders(Long userId) {
        return orderRepository.findByUserId(userId);
    }

    public Order getOrderById(Long orderId) {
        return orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found with ID: " + orderId));
    }

    /**
     * Physically removes the order record from the database.
     * CascadeType.ALL in the Order entity handles removing items.
     */
    @Transactional
    public void deleteOrderById(Long id) {
        if (!orderRepository.existsById(id)) {
            throw new RuntimeException("Cannot delete: Order not found with ID: " + id);
        }
        orderRepository.deleteById(id);
    }

    @Transactional
    public Order placeOrder(Order order) {
        // 1. Validate stock and items
        if (order.getItems() != null) {
            for (OrderItem item : order.getItems()) {
                Product p = productRepository.findById(item.getProductId())
                        .orElseThrow(() -> new RuntimeException("Product not found"));

                // Check if product is active and has sufficient stock
                if (p.getStockQuantity() < item.getQuantity()) {
                    throw new RuntimeException("Insufficient stock for " + p.getName());
                }

                // Deduct stock quantity
                p.setStockQuantity(p.getStockQuantity() - item.getQuantity());
                productRepository.save(p);
            }
        }

        // 2. Set default order details & statuses
        order.setOrderStatus("PENDING");
        order.setPaymentStatus("PENDING");
        String txnId = "TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        order.setTransactionId(txnId);

        // 3. IMPORTANT: Hibernate saves the Order FIRST to get an ID.
        // Because of the JoinColumn mapping in Order.java,
        // Hibernate now knows how to link order_id to order_items automatically.
        Order savedOrder = orderRepository.save(order);

        // 4. Create associated transaction record using the NEW order_id
        Transaction txn = new Transaction();
        txn.setTransactionId(txnId);
        txn.setOrderId(savedOrder.getOrderId()); // Uses the newly generated ID
        txn.setAmount(savedOrder.getFinalAmount());
        txn.setDescription("Purchase via " + savedOrder.getPaymentMethod());
        txn.setStatus("PENDING");
        transactionRepository.save(txn);

        return savedOrder;
    }

    @Transactional
    public Order updateOrderStatus(Long orderId, String status) {
        Order order = orderRepository.findById(orderId).orElseThrow();
        Transaction txn = transactionRepository.findByTransactionId(order.getTransactionId());

        if ("APPROVED".equals(status)) {
            order.setPaymentStatus("PAID");
            order.setOrderStatus("CONFIRMED");
        } else if ("DELIVERED".equals(status)) {
            order.setOrderStatus("COMPLETED");
        } else if ("REJECTED".equals(status)) {
            order.setPaymentStatus("FAILED");
            order.setOrderStatus("CANCELLED");
            if (txn != null) txn.setStatus("FAILED");
        }

        // Update transaction status if payment is confirmed
        if (txn != null && "PAID".equals(order.getPaymentStatus())) {
            txn.setStatus("SUCCESS");
        }

        if (txn != null) transactionRepository.save(txn);
        return orderRepository.save(order);
    }
}