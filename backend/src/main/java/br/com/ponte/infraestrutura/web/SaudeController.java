package br.com.ponte.infraestrutura.web;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/saude")
public class SaudeController {
    public record SaudeResponse(String status) {}

    @GetMapping
    public SaudeResponse status() {
        return new SaudeResponse("UP");
    }
}
