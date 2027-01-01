package com.cal.archivum.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;


@Entity
@Getter @Setter
@Table(name = "worlds")
public class World {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "world_id" ,nullable = false)
    private Long worldId;




    @Column(name = "world_name" ,nullable = false)
    private String worldName;

    @Column(name = "world_desc")
    private String worldDesc;

    @Column(name = "world_genre", length = 100)
    private String worldGenre;

    @Column(name = "world_era", length = 150)
    private String worldEra;

    @Column(name = "world_history", columnDefinition = "TEXT")
    private String worldHistory;

    @Column(name = "world_notes", columnDefinition = "TEXT")
    private String worldNotes;

    @Column(name = "created_at")
    private Instant createdAt;

    @JoinColumn(name = "user_id" , nullable = false)
    @ManyToOne(fetch = FetchType.LAZY)
    private User owner;

    @PrePersist
    protected void setTime() {
        createdAt = Instant.now();
    }


}
