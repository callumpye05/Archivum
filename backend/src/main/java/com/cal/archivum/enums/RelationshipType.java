package com.cal.archivum.enums;
public enum RelationshipType {
    SIBLING(true),
    PARTNER(true),
    PARENT(false),
    CHILD(false),
    ENEMY(false),
    RIVAL(false);

    private final boolean symmetric;
    RelationshipType(boolean symmetric) {
        this.symmetric =symmetric;
    }

    public boolean isSymmetric() {
        return symmetric;
    }
}