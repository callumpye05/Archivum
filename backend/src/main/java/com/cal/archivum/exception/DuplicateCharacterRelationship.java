package com.cal.archivum.exception;

public class DuplicateCharacterRelationship extends RuntimeException {
    public DuplicateCharacterRelationship() {
        super("This character relationship already exists");
    }

    public DuplicateCharacterRelationship(Throwable cause) {
        super("This character relationship already exists", cause);
    }
}
