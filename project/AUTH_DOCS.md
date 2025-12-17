## FoodFlow Authentication & Roles

### Overview

- Email/password accounts are created in **Firebase Authentication**.
- Role metadata is stored in **Cloud Firestore** in a `users` collection.
- A global `AuthProvider` (see `src/AuthContext.tsx`) watches Firebase auth state and loads the role for the signed-in user.

### Firebase Collections

- **Collection**: `users`
  - **Document ID**: Firebase `uid` of the user.
  - **Fields**:
    - `email` – user email (string)
    - `role` – one of `admin`, `user`, `delivery`
    - `createdAt` – ISO timestamp string

- **Collection**: `customers`
  - Created when a **User** registers.
  - **Document ID**: same `uid` as in `users`.
  - **Fields**:
    - `email`
    - `role: "user"`
    - `createdAt`

- **Collection**: `deliveryPartners`
  - Created when a **Delivery Boy** registers.
  - **Document ID**: same `uid` as in `users`.
  - **Fields**:
    - `email`
    - `role: "delivery"`
    - `createdAt`

### Registration Flow

- Screens:
  - Admin: `AdminRegister` (`/admin/register`) → role `admin`
  - User: `UserRegister` (`/user/register`) → role `user`
  - Delivery: `DeliveryRegister` (`/delivery/register`) → role `delivery`
- Each registration page:
  1. Calls `createUserWithEmailAndPassword(auth, email, password)`.
  2. Writes a Firestore doc `users/{uid}` with `{ email, role, createdAt }`.
  3. For **User**: also writes `customers/{uid}` with the same data.
  4. For **Delivery Boy**: also writes `deliveryPartners/{uid}` with the same data.
  5. Redirects to the matching dashboard route.

### Login Flow

- Screens:
  - Admin: `AdminLogin` (`/admin/login`) → redirects to `/admin/dashboard`
  - User: `UserLogin` (`/user/login`) → redirects to `/user/dashboard`
  - Delivery: `DeliveryLogin` (`/delivery/login`) → redirects to `/delivery/dashboard`
- Each login page:
  - Calls `signInWithEmailAndPassword(auth, email, password)`.
  - On success, user is signed into Firebase Auth and redirected.

### Role-Based Protection

- `src/App.tsx` defines `ProtectedRoute`, which:
  - Uses `useAuth()` from `AuthContext` to get `user`, `role`, `loading`.
  - While loading, shows a neutral loading screen.
  - If not signed in, redirects to `/login-selection`.
  - If signed in but with a different role, redirects to that role's dashboard.
- Protected routes:
  - `/admin/dashboard` – allowedRole `admin`
  - `/user/dashboard` – allowedRole `user`
  - `/delivery/dashboard` – allowedRole `delivery`

### Dashboards

- Admin: `AdminDashboard.tsx`
- User: `UserDashboard.tsx`
- Delivery: `DeliveryDashboard.tsx`
- All dashboards:
  - Use the same orange-centered palette and card-based layout as the rest of the app.
  - Include a **Logout** button that calls `signOut(auth)` and returns to `/`.

### How to View Data in Firebase

- **Authentication → Users**:
  - Every successful registration creates a new user record automatically.
  - Provider: *Email/Password*.
- **Firestore**:
  - `users` collection: one document per registered account with `role`.
  - `customers` collection: all normal user accounts.
  - `deliveryPartners` collection: all delivery-boy accounts.


