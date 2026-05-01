# Security Specification - Educational Platform

## Data Invariants
1. A Student must belong to a Class.
2. A Lesson or Exam must be associated with a Class and a Teacher.
3. A Teacher can only create content (Lessons/Exams) for their assigned classes.
4. A Student can only view content for their own class.
5. Users cannot change their own roles or assigned classes (only Admin can).
6. Massar IDs must follow a specific pattern (e.g., starts with a letter followed by numbers).

## The Dirty Dozen Payloads (Rejection Tests)

1. **Self-Promotion**: Authenticated Student tries to update their role to 'admin'.
2. **Class Injection**: Teacher tries to create a lesson for a class not assigned to them.
3. **Data Snooping**: Student tries to list messages where they are neither sender nor receiver.
4. **Shadow Field**: Admin tries to create a user with a non-whitelisted field 'isInternalEmployee'.
5. **ID Poisoning**: User tries to create a document with a 2KB string as ID.
6. **Orphaned Content**: Teacher tries to create an exam for a non-existent class ID.
7. **Role Spoofing**: User tries to create a profile for themselves with 'teacher' role during initial registration.
8. **PII Leak**: Random authenticated user tries to 'get' another student's Massar ID.
9. **Terminal Edit**: User tries to edit a lesson that was marked as 'archived' (if applicable).
10. **Global Search**: User tries to list all users in the system.
11. **Massar Theft**: Student A tries to update Student B's Massar ID.
12. **Fake Timestamp**: User tries to set 'createdAt' to a date in the future instead of `request.time`.

## Firestore Rules Draft logic
- `isValidUser(data)`
- `isAdmin()`
- `isTeacher()`
- `isStudent()`
- `belongsToClass(classId)`
