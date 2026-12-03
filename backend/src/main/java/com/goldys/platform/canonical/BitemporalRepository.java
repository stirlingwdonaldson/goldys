package com.goldys.platform.canonical;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.NoRepositoryBean;

@NoRepositoryBean
public interface BitemporalRepository<T extends BitemporalEntity> extends JpaRepository<T, UUID> {}
