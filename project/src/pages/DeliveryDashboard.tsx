import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Truck, Route, CheckCircle2, Star } from 'lucide-react';
import { signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  updateDoc,
  where,
  setDoc,
  increment,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../AuthContext';

type OrderStatus = 'pending' | 'picked' | 'on_the_way' | 'completed';

type Order = {
  id: string;
  foodName: string;
  pickupAddress?: string;
  userAddress?: string;
  userName?: string;
  price?: number;
  createdAt?: string;
  status: OrderStatus;
  volunteerId?: string;
  volunteerName?: string;
};

type Profile = {
  name?: string;
  email?: string;
  phone?: string;
  vehicleType?: 'bike' | 'car' | 'other';
  status?: 'available' | 'busy';
};

type Review = {
  id: string;
  rating: number;
  comment?: string;
  userName?: string;
};

const PER_DELIVERY_CREDIT = 40;

function formatTime(value: any): string {
  if (!value) return '';
  // Firestore Timestamp support
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (typeof value === 'object' && (value as any).toDate) {
    return (value as any).toDate().toLocaleString();
  }
  return String(value);
}

function DeliveryDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [availableOrders, setAvailableOrders] = useState<Order[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);

  const activeDeliveries = useMemo(
    () => myOrders.filter((o) => o.status !== 'completed'),
    [myOrders]
  );

  const completedDeliveries = useMemo(
    () => myOrders.filter((o) => o.status === 'completed'),
    [myOrders]
  );

  const totalCredits = completedDeliveries.length * PER_DELIVERY_CREDIT;

  const averageRating =
    reviews.length === 0
      ? 0
      : reviews.reduce((sum, r) => sum + (r.rating ?? 0), 0) / reviews.length;

  useEffect(() => {
    if (!user) return;

    const ordersRef = collection(db, 'orders');

    // Load all orders and filter client-side to avoid index issues and ensure
    // both old and new pending orders appear for volunteers.
    const pendingQuery = query(ordersRef);
    const unsubAvailable = onSnapshot(pendingQuery, (snap) => {
      const next: Order[] = snap.docs
        .map((d) => {
          const data = d.data() as any;
          return {
            id: d.id,
            foodName: data.foodName ?? '',
            pickupAddress: data.pickupAddress ?? data.address ?? '',
            userAddress: data.address ?? '',
            userName: data.userName,
            price: data.price,
            createdAt: formatTime(data.createdAt),
            status: (data.status ?? 'pending') as OrderStatus,
            volunteerId: data.volunteerId,
          };
        })
        .filter((o) => o.status === 'pending' && !o.volunteerId);
      setAvailableOrders(next);
    });

    const mineQuery = query(ordersRef, where('volunteerId', '==', user.uid));
    const unsubMine = onSnapshot(mineQuery, (snap) => {
      const next: Order[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          foodName: data.foodName ?? '',
          pickupAddress: data.pickupAddress ?? data.address ?? '',
          userAddress: data.address ?? '',
          userName: data.userName,
            price: data.price,
            createdAt: formatTime(data.createdAt),
          status: (data.status ?? 'pending') as OrderStatus,
          volunteerId: data.volunteerId,
          volunteerName: data.volunteerName,
        };
      });
      setMyOrders(next);
    });

    const profileDoc = doc(db, 'deliveryPartners', user.uid);
    const unsubProfile = onSnapshot(profileDoc, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        setProfile({
          name: data.name ?? user.displayName ?? '',
          email: data.email ?? user.email ?? '',
          phone: data.phone ?? '',
          vehicleType: data.vehicleType ?? 'bike',
          status: data.status ?? 'available',
        });
      } else {
        setProfile({
          name: user.displayName ?? '',
          email: user.email ?? '',
          phone: '',
          vehicleType: 'bike',
          status: 'available',
        });
      }
    });

    const reviewsRef = collection(db, 'reviews');
    const reviewsQuery = query(reviewsRef, where('volunteerId', '==', user.uid));
    const unsubReviews = onSnapshot(reviewsQuery, (snap) => {
      const next: Review[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          rating: data.rating ?? 0,
          comment: data.comment,
          userName: data.userName,
        };
      });
      setReviews(next);
    });

    return () => {
      unsubAvailable();
      unsubMine();
      unsubProfile();
      unsubReviews();
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const earnDoc = doc(db, 'volunteerEarnings', user.uid);
    void addDoc(collection(db, '_noop'), { updatedAt: new Date().toISOString() }).catch(() => {});
    void updateDoc(earnDoc, {
      completedDeliveries: completedDeliveries.length,
      creditsPerDelivery: PER_DELIVERY_CREDIT,
      totalCredits,
      updatedAt: new Date().toISOString(),
    }).catch(() => {
      // ignore if doc missing; we'll create with set if needed later
    });
  }, [user, completedDeliveries.length, totalCredits]);

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  const handleAcceptOrder = async (order: Order) => {
    if (!user || profile?.status !== 'available') {
      alert('You must be available to accept new orders.');
      return;
    }
    setAcceptingOrderId(order.id);
    try {
      const ref = doc(db, 'orders', order.id);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Order no longer exists.');
        const data = snap.data() as any;
        if (data.volunteerId || data.status !== 'pending') {
          throw new Error('This order was already taken by another partner.');
        }
        tx.update(ref, {
          volunteerId: user.uid,
          volunteerName: profile?.name || user.displayName || user.email || 'Delivery Partner',
          status: 'picked',
        });
      });

      // Track assignment under this delivery partner
      const partnerRef = doc(db, 'deliveryPartners', user.uid);
      await setDoc(
        partnerRef,
        {
          name: profile?.name ?? user.displayName ?? '',
          email: profile?.email ?? user.email ?? '',
          assignedOrdersCount: increment(1),
        },
        { merge: true }
      );

      setTimeout(() => {
        document
          .getElementById('active-delivery-section')
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 200);
    } catch (err: any) {
      alert(err.message ?? 'Failed to accept order.');
    } finally {
      setAcceptingOrderId(null);
    }
  };

  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    if (!user || order.volunteerId && order.volunteerId !== user.uid) {
      alert('Only the assigned delivery partner can update this order.');
      return;
    }
    setUpdatingStatusId(order.id);
    try {
      const ref = doc(db, 'orders', order.id);
      await updateDoc(ref, {
        status: nextStatus,
        completedAt: nextStatus === 'completed' ? new Date().toISOString() : null,
      });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleProfileSave = async () => {
    if (!user || !profile) return;
    setProfileSaving(true);
    try {
      const ref = doc(db, 'deliveryPartners', user.uid);
      await updateDoc(ref, {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        vehicleType: profile.vehicleType,
        status: profile.status,
      }).catch(async () => {
        await addDoc(collection(db, 'deliveryPartners'), {
          id: user.uid,
          ...profile,
        });
      });
    } finally {
      setProfileSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-50">
      <header className="py-6 px-6 flex items-center justify-between max-w-6xl mx-auto">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
            <Truck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Delivery Dashboard</h1>
            <p className="text-sm text-gray-600">Accept deliveries and update order status</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center px-4 py-2 text-sm font-semibold text-orange-600 bg-white border border-orange-100 rounded-lg shadow-sm hover:bg-orange-50 transition-colors"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Logout
        </button>
      </header>

      <main className="max-w-6xl mx-auto px-6 pb-16 space-y-10 mt-8">
        {/* Summary cards */}
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <Route className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Available Orders</h2>
            <p className="text-sm text-gray-600 mb-3">
              Pick new deliveries from the queue when you&apos;re ready.
            </p>
            <p className="text-xs text-gray-500">
              Waiting orders:{' '}
              <span className="font-semibold text-orange-600">{availableOrders.length}</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <CheckCircle2 className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Active Delivery</h2>
            <p className="text-sm text-gray-600 mb-3">
              Stay on top of your current drop-off and keep users updated.
            </p>
            <p className="text-xs text-gray-500">
              In progress:{' '}
              <span className="font-semibold text-orange-600">{activeDeliveries.length}</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <Truck className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Credits</h2>
            <p className="text-sm text-gray-600 mb-3">
              Track your completed deliveries and total earnings.
            </p>
            <p className="text-xs text-gray-500">
              Completed:{' '}
              <span className="font-semibold text-orange-600">
                {completedDeliveries.length}
              </span>{' '}
              · Credits:{' '}
              <span className="font-semibold text-orange-600">{totalCredits}</span>
            </p>
          </div>
        </div>

        {/* SECTION 1: Available Orders */}
        <section
          id="active-delivery-section"
          className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100"
        >
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Route className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Available Orders</h2>
              <p className="text-sm text-gray-600">
                Accept new deliveries from users who are waiting for a partner.
              </p>
            </div>
          </div>

          {availableOrders.length === 0 ? (
            <p className="text-sm text-gray-500">No pending orders are waiting right now.</p>
          ) : (
            <div className="space-y-4">
              {availableOrders.map((order) => (
                <div
                  key={order.id}
                  className="border border-orange-100 rounded-xl p-4 bg-orange-50/60 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {order.foodName}{' '}
                      <span className="text-xs text-gray-500">#{order.id.slice(0, 7)}</span>
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      Pickup: {order.pickupAddress ?? '—'}
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      User address: {order.userAddress ?? '—'}
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      Placed at: {order.createdAt ?? '—'}
                    </p>
                  </div>
                  <div className="md:text-right space-y-2 text-sm">
                    {order.price != null && (
                      <p className="font-semibold text-gray-900">₹{order.price.toFixed(2)}</p>
                    )}
                    <div className="flex md:justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleAcceptOrder(order)}
                        disabled={acceptingOrderId === order.id}
                        className="px-4 py-1.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white text-xs font-semibold rounded-lg hover:from-orange-600 hover:to-orange-700 transition-all duration-300 shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {acceptingOrderId === order.id ? 'Accepting...' : 'Accept Order'}
                      </button>
                      <button
                        type="button"
                        className="px-4 py-1.5 border border-gray-300 text-xs font-semibold rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 2: Active Delivery */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Active Delivery</h2>
              <p className="text-sm text-gray-600">
                Update the live status of your current delivery step by step.
              </p>
            </div>
          </div>

          {activeDeliveries.length === 0 ? (
            <p className="text-sm text-gray-500">
              You don&apos;t have any active deliveries. Accept an order to get started.
            </p>
          ) : (
            <div className="space-y-4">
              {activeDeliveries.map((order) => (
                <div key={order.id} className="border border-orange-100 rounded-xl p-4 bg-orange-50/60 space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {order.foodName}{' '}
                      <span className="text-xs text-gray-500">#{order.id.slice(0, 7)}</span>
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      Pickup: {order.pickupAddress ?? '—'}
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      User address: {order.userAddress ?? '—'}
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      Current status: {order.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => handleUpdateOrderStatus(order, 'on_the_way')}
                      disabled={order.status !== 'picked' || updatingStatusId === order.id}
                      className={`px-3 py-1.5 rounded-full font-semibold border transition-colors ${
                        order.status === 'on_the_way' || order.status === 'completed'
                          ? 'bg-orange-500 text-white border-orange-500'
                          : order.status !== 'picked'
                          ? 'bg-gray-100 text-gray-500 border-gray-200'
                          : 'bg-white text-orange-700 border-orange-300 hover:bg-orange-50'
                      }`}
                    >
                      Picked Up
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateOrderStatus(order, 'completed')}
                      disabled={order.status !== 'on_the_way' || updatingStatusId === order.id}
                      className={`px-3 py-1.5 rounded-full font-semibold border transition-colors ${
                        order.status === 'completed'
                          ? 'bg-orange-500 text-white border-orange-500'
                          : order.status !== 'on_the_way'
                          ? 'bg-gray-100 text-gray-500 border-gray-200'
                          : 'bg-white text-orange-700 border-orange-300 hover:bg-orange-50'
                      }`}
                    >
                      Delivered
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 3: Delivery History */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Delivery History</h2>
              <p className="text-sm text-gray-600">
                Read-only view of your completed deliveries.
              </p>
            </div>
          </div>

          {completedDeliveries.length === 0 ? (
            <p className="text-sm text-gray-500">You haven&apos;t completed any deliveries yet.</p>
          ) : (
            <div className="space-y-3">
              {completedDeliveries.map((order) => (
                <div
                  key={order.id}
                  className="border border-gray-100 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 hover:bg-orange-50/40 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{order.foodName}</p>
                    <p className="text-xs text-gray-600 mt-1">
                      User: {order.userName ?? '—'}
                    </p>
                    <p className="text-xs text-gray-600 mt-1">
                      Pickup: {order.pickupAddress ?? '—'}
                    </p>
                  </div>
                  <div className="md:text-right text-sm">
                    {order.price != null && (
                      <p className="font-semibold text-gray-900 mb-1">
                        ₹{order.price.toFixed(2)}
                      </p>
                    )}
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200">
                      Completed
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 4 & 5: Credits and Reviews */}
        <section className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <Truck className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Credits</h2>
                <p className="text-sm text-gray-600">
                  Summary of your completed deliveries and earnings.
                </p>
              </div>
            </div>
            <p className="text-sm text-gray-700 mb-1">
              Completed deliveries:{' '}
              <span className="font-semibold text-orange-600">
                {completedDeliveries.length}
              </span>
            </p>
            <p className="text-sm text-gray-700 mb-1">
              Credits per delivery:{' '}
              <span className="font-semibold text-orange-600">{PER_DELIVERY_CREDIT}</span>
            </p>
            <p className="text-sm text-gray-700">
              Total credits:{' '}
              <span className="font-semibold text-orange-600">{totalCredits}</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <Star className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Reviews</h2>
                <p className="text-sm text-gray-600">
                  See how users rate your completed deliveries.
                </p>
              </div>
            </div>

            {reviews.length === 0 ? (
              <p className="text-sm text-gray-500">You haven&apos;t received any reviews yet.</p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-gray-700 flex items-center">
                  <span className="font-semibold text-orange-600 mr-1">
                    {averageRating.toFixed(1)}
                  </span>
                  <Star className="w-4 h-4 text-orange-500 mr-1" />
                  <span className="text-xs text-gray-500">based on {reviews.length} reviews</span>
                </p>
                {reviews.slice(0, 3).map((r) => (
                  <div
                    key={r.id}
                    className="border border-gray-100 rounded-xl p-3 text-xs bg-orange-50/40"
                  >
                    <p className="font-semibold text-gray-900 mb-1">
                      {r.userName ?? 'User'} · {r.rating.toFixed(1)}
                      <Star className="inline w-3 h-3 text-orange-500 ml-1" />
                    </p>
                    {r.comment && <p className="text-gray-700">{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 6: Availability & Profile */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Truck className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Availability & Profile</h2>
              <p className="text-sm text-gray-600">
                Keep your details up to date so orders reach the right partner.
              </p>
            </div>
          </div>

          {profile && (
            <div className="grid md:grid-cols-3 gap-6 text-sm">
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                  <input
                    type="text"
                    value={profile.name ?? ''}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={profile.email ?? ''}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-600 cursor-not-allowed"
                    readOnly
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={profile.phone ?? ''}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Vehicle Type
                  </label>
                  <select
                    value={profile.vehicleType ?? 'bike'}
                    onChange={(e) =>
                      setProfile({ ...profile, vehicleType: e.target.value as any })
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all bg-white"
                  >
                    <option value="bike">Bike</option>
                    <option value="car">Car</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Availability
                  </label>
                  <select
                    value={profile.status ?? 'available'}
                    onChange={(e) =>
                      setProfile({ ...profile, status: e.target.value as 'available' | 'busy' })
                    }
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all bg-white"
                  >
                    <option value="available">Available</option>
                    <option value="busy">Offline</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-500">
                    Only available partners are shown new pending orders.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleProfileSave}
                  disabled={profileSaving}
                  className="mt-4 w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white font-semibold py-2.5 rounded-lg hover:from-orange-600 hover:to-orange-700 transition-all duration-300 shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {profileSaving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default DeliveryDashboard;


