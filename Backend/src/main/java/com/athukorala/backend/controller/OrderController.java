package com.athukorala.backend.controller;

import com.athukorala.backend.model.Order;
import com.athukorala.backend.service.OrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
// Explicitly allow all necessary methods for the Admin and Tracking panels
@CrossOrigin(origins = {"http://localhost:3000", "http://localhost:3001"},
        methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PATCH, RequestMethod.DELETE, RequestMethod.OPTIONS})
public class OrderController {

    @Autowired
    private OrderService orderService;

    @PostMapping("/checkout")
    public Order checkout(@RequestBody Order order) {
        return orderService.placeOrder(order);
    }

    @GetMapping("/user/{userId}")
    public List<Order> getOrderHistory(@PathVariable Long userId) {
        return orderService.getUserOrders(userId);
    }

    /**
     * NEW: This fixes the "Network Error" when clicking Cancel Order
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteOrder(@PathVariable Long id) {
        try {
            orderService.deleteOrderById(id);
            return ResponseEntity.ok("Order cancelled and deleted successfully");
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("Error: " + e.getMessage());
        }
    }

    @GetMapping("/{orderId}/receipt")
    public String getReceiptData(@PathVariable Long orderId) {
        Order order = orderService.getOrderById(orderId);
        return "ATHUKORALA HARDWARE\n" +
                "Transaction Receipt\n" +
                "--------------------\n" +
                "Order ID: #" + order.getOrderId() + "\n" +
                "Transaction: " + order.getTransactionId() + "\n" +
                "Amount: Rs." + order.getFinalAmount() + "\n" +
                "Status: " + order.getOrderStatus() + "\n" +
                "Date: " + order.getCreatedAt();
    }

    @GetMapping("/admin/all")
    public List<Order> getAllOrdersForAdmin() {
        return orderService.getAllOrders();
    }

    @PatchMapping("/admin/{orderId}/status")
    public Order updateStatus(@PathVariable Long orderId, @RequestBody Map<String, String> statusUpdate) {
        return orderService.updateOrderStatus(orderId, statusUpdate.get("status"));
    }
}