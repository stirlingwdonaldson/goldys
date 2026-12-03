package com.goldys.platform.canonical;

import java.time.Clock;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ProductService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final ProductRepository repository;

  ProductService(ProductRepository repository) {
    this.repository = repository;
  }

  @Transactional
  UUID resolve(String name) {
    Optional<Product> existing = repository.findByName(name);
    if (existing.isPresent()) {
      return existing.get().id();
    }
    Product product = Product.create(UUID.randomUUID(), name, CLOCK.instant());
    return repository.save(product).id();
  }
}
