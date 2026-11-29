package com.cal.archivum.exception;

public class CharacterRelationshipNotFound extends RuntimeException {
    public CharacterRelationshipNotFound(Long id) {
        super("The relationship with id : " + id + " wasn't found");
    }
}
