# Evidence Model

Evidence is separate from requirements. An evidence item has a content-derived
stable ID, content hash, type, display source, metadata, annotations,
classifications, and relationships. The local MVP validates type and size
before hashing an image, PDF, or text reference and stores metadata plus the hash rather than
silently uploading the raw file.

Reticle never guesses why a reference was supplied. Classifications such as
`LIKE`, `REFERENCE`, `INSPIRATION_ONLY`, and `DO_NOT_COPY` are explicit user
decisions. Extracted properties remain evidence until a user confirms the
resulting requirement or visual direction.
