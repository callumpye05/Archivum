package com.cal.archivum.entity;


import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Getter @Setter
@Table(name = "characters")
public class WorldCharacter {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "character_id" ,nullable = false)
    private Long characterId;

    @Column(name = "character_name" , nullable = false)
    private String characterName;

    @Column(name = "character_species" , nullable = false)
    private String characterSpecies;

    @Column(name = "character_age" , nullable = false)
    private Integer age;

    @Column(name = "character_desc")
    private String characterDescription;

    @Column(name = "character_nationality")
    private String characterNationality;

    @Column(name = "character_alias", length = 100)
    private String characterAlias;

    @Column(name = "character_gender", length = 100)
    private String characterGender;

    @Column(name = "character_occupation", length = 150)
    private String characterOccupation;

    @Column(name = "character_appearance", columnDefinition = "TEXT")
    private String characterAppearance;

    @Column(name = "character_personality", columnDefinition = "TEXT")
    private String characterPersonality;

    @Column(name = "character_background", columnDefinition = "TEXT")
    private String characterBackground;

    @Column(name = "character_motivation", columnDefinition = "TEXT")
    private String characterMotivation;

    @Column(name = "created_at" , nullable = false)
    private Instant createdAt;

    @JoinColumn(name = "world_id" , nullable = false)
    @ManyToOne
    private World world;

    @PrePersist
    protected void setTime() {
        createdAt = Instant.now();
    }

}
