# Firestore rules for CODEK accounts

CODEK keeps the projects of a signed-in person in `users/{uid}/codek/{projectId}` (plus one `_tools` document for DESIGNEK and BASEK).
A "pro" account (the tools only, no lessons) is `users/{uid}/meta/account` with `{ role: "pro" }`.

Add these rules inside `match /databases/{database}/documents { ... }` of the rules published in the Firebase console
(Firestore Database -> Rules). Keep the existing rules; only add what is missing.

```
// the projects of CODEK: only the owner
match /users/{uid}/codek/{docId} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}

// the role of an account: the tools-only account may be created once, by its owner
// (merge with the existing rule of users/{uid}/meta/{doc} if it already allows "student" / "teacher")
match /users/{uid}/meta/account {
  allow read: if request.auth != null && request.auth.uid == uid;
  allow create: if request.auth != null && request.auth.uid == uid
                && request.resource.data.role in ["student", "teacher", "pro"];
}
```

If the rules already contain a general `match /users/{uid}/{document=**}` for the owner, nothing needs to be added for `codek`;
only check that the role `pro` is allowed in `meta/account`.
