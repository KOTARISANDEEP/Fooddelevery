import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Utensils, Clock, MapPin } from 'lucide-react';
import { signOut } from 'firebase/auth';
import {
  collection,
  addDoc,
  onSnapshot,
  orderBy,
  query,
  where,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../AuthContext';

type FoodStatus = 'open' | 'closed';

type Food = {
  id: string;
  name: string;
  description: string;
  address: string;
  openTime: string;
  closeTime: string;
  price: number;
  status: FoodStatus;
  imageUrl?: string;
};

type OrderStatus = 'pending' | 'picked' | 'on_the_way' | 'completed';

type Order = {
  id: string;
  foodId: string;
  foodName: string;
  userId: string;
  status: OrderStatus;
  volunteerName?: string;
  price?: number;
  address?: string;
  createdAt?: string;
  completedAt?: string;
};

type Address = {
  id: string;
  label: string;
  line: string;
  isDefault?: boolean;
};

function formatTime(ts?: Timestamp | string) {
  if (!ts) return '—';
  if (typeof ts === 'string') return ts;
  return ts.toDate().toLocaleString();
}

function statusLabel(status: OrderStatus) {
  if (status === 'pending') return 'Pending';
  if (status === 'picked') return 'Picked';
  if (status === 'on_the_way') return 'On the way';
  return 'Completed';
}

function UserDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [foods, setFoods] = useState<Food[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | 'pickup'>('pickup');
  const [orderingFood, setOrderingFood] = useState<Food | null>(null);
  const [orderFormName, setOrderFormName] = useState('');
  const [orderFormPhone, setOrderFormPhone] = useState('');
  const [orderFormAddress, setOrderFormAddress] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const [newAddressLabel, setNewAddressLabel] = useState('Home');
  const [newAddressLine, setNewAddressLine] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  useEffect(() => {
    if (!user) return;

    const foodsRef = collection(db, 'foods');
    const foodsQuery = query(foodsRef, orderBy('createdAt', 'desc'));

    const unsubFoods = onSnapshot(foodsQuery, (snap) => {
      const next: Food[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          name: data.name ?? '',
          description: data.description ?? '',
          address: data.address ?? '',
          openTime: data.openTime ?? '',
          closeTime: data.closeTime ?? '',
          price: data.price ?? 0,
          status: (data.status ?? 'open') as FoodStatus,
          imageUrl: data.imageUrl,
        };
      });
      setFoods(next);
    });

    const ordersRef = collection(db, 'orders');
    const ordersQuery = query(ordersRef, where('userId', '==', user.uid));

    const unsubOrders = onSnapshot(ordersQuery, (snap) => {
      const next: Order[] = snap.docs
        .map((d) => {
          const data = d.data() as any;
          return {
            id: d.id,
            foodId: data.foodId,
            foodName: data.foodName,
            userId: data.userId,
            status: (data.status ?? 'pending') as OrderStatus,
            volunteerName: data.volunteerName,
            price: data.price,
            address: data.address,
            createdAt: data.createdAt
              ? formatTime(data.createdAt)
              : undefined,
            completedAt: data.completedAt
              ? formatTime(data.completedAt)
              : undefined,
          };
        })
        .sort((a, b) => {
          // sort newest first if timestamps available
          if (!a.createdAt || !b.createdAt) return 0;
          return a.createdAt < b.createdAt ? 1 : -1;
        });
      setOrders(next);
    });

    const addressesRef = collection(db, 'addresses');
    const addressesQuery = query(addressesRef, where('userId', '==', user.uid));

    const unsubAddresses = onSnapshot(addressesQuery, (snap) => {
      const next: Address[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          label: data.label ?? 'Address',
          line: data.line ?? '',
          isDefault: data.isDefault ?? false,
        };
      });
      setAddresses(next);
    });

    return () => {
      unsubFoods();
      unsubOrders();
      unsubAddresses();
    };
  }, [user]);

  useEffect(() => {
    if (addresses.length > 0 && selectedAddressId === 'pickup') {
      const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
      setSelectedAddressId(defaultAddress.id);
    }
  }, [addresses, selectedAddressId]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'completed'),
    [orders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'completed'),
    [orders]
  );

  const openFoods = useMemo(
    () => foods.filter((f) => (f.status ?? 'open') === 'open'),
    [foods]
  );

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  const startOrder = (food: Food) => {
    if (!user) return;
    setOrderingFood(food);
    setOrderError(null);

    const selectedAddress =
      addresses.length > 0 && selectedAddressId !== 'pickup'
        ? addresses.find((a) => a.id === selectedAddressId)
        : undefined;

    setOrderFormName(user.displayName ?? '');
    setOrderFormPhone('');
    setOrderFormAddress(selectedAddress?.line || food.address);
  };

  const handleSubmitOrder = async () => {
    if (!user || !orderingFood) return;
    if (!orderFormName.trim() || !orderFormPhone.trim() || !orderFormAddress.trim()) {
      setOrderError('Please fill in your name, contact number, and address.');
      return;
    }

    setOrderSubmitting(true);
    setOrderError(null);

    try {
      await addDoc(collection(db, 'orders'), {
        foodId: orderingFood.id,
        foodName: orderingFood.name,
        userId: user.uid,
        userName: orderFormName.trim(),
        userPhone: orderFormPhone.trim(),
        price: orderingFood.price,
        address: orderFormAddress.trim(),
        status: 'pending',
        createdAt: Timestamp.now(),
      });

      setOrderingFood(null);
      setOrderFormName('');
      setOrderFormPhone('');
      setOrderFormAddress('');

      setTimeout(() => {
        document.getElementById('active-orders-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } catch (err: any) {
      setOrderError(err.message ?? 'Failed to place order. Please try again.');
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleAddAddress = async () => {
    if (!user || !newAddressLine.trim()) return;
    setSavingAddress(true);
    try {
      await addDoc(collection(db, 'addresses'), {
        userId: user.uid,
        label: newAddressLabel || 'Address',
        line: newAddressLine,
        isDefault: addresses.length === 0,
        createdAt: Timestamp.now(),
      });
      setNewAddressLine('');
    } finally {
      setSavingAddress(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-50">
      <header className="py-6 px-6 flex items-center justify-between max-w-6xl mx-auto">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
            <Utensils className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">User Dashboard</h1>
            <p className="text-sm text-gray-600">Browse menus, place orders, and track deliveries</p>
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
        {/* Overview cards */}
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <Utensils className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Available Food</h2>
            <p className="text-sm text-gray-600 mb-3">
              Freshly prepared meals ready for you to order right now.
            </p>
            <p className="text-xs text-gray-500">
              Open items:{' '}
              <span className="font-semibold text-orange-600">
                {openFoods.length}
              </span>
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <Clock className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Active Orders</h2>
            <p className="text-sm text-gray-600 mb-3">
              Track your orders in real time as they move from kitchen to door.
            </p>
            <p className="text-xs text-gray-500">
              In progress:{' '}
              <span className="font-semibold text-orange-600">
                {activeOrders.length}
              </span>
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <MapPin className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Saved Addresses</h2>
            <p className="text-sm text-gray-600 mb-3">
              Quickly choose where you&apos;d like your meals delivered or picked up.
            </p>
            <p className="text-xs text-gray-500">
              Saved addresses:{' '}
              <span className="font-semibold text-orange-600">
                {addresses.length}
              </span>
            </p>
          </div>
        </div>

        {/* SECTION 1: Available Food */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <Utensils className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Available Food</h2>
                <p className="text-sm text-gray-600">
                  Choose from open items curated by the FoodFlow team.
                </p>
              </div>
            </div>

            {addresses.length > 0 && (
              <div className="flex items-center space-x-2 text-xs text-gray-600">
                <span className="hidden sm:inline">Deliver / pickup to:</span>
                <select
                  value={selectedAddressId}
                  onChange={(e) => setSelectedAddressId(e.target.value as any)}
                  className="px-3 py-2 border border-gray-300 rounded-full bg-white focus:ring-2 focus:ring-orange-500 focus:border-transparent text-xs"
                >
                  <option value="pickup">Use pickup address</option>
                  {addresses.map((addr) => (
                    <option key={addr.id} value={addr.id}>
                      {addr.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {orderError && (
            <p className="mb-4 text-sm text-red-500">{orderError}</p>
          )}

          {openFoods.length === 0 ? (
            <p className="text-sm text-gray-500">No open food items are available right now.</p>
          ) : (
            <div className="grid md:grid-cols-3 gap-6">
              {openFoods.map((food) => (
                <article
                  key={food.id}
                  className="bg-gradient-to-br from-orange-50 to-white border border-orange-100 rounded-2xl shadow-sm hover:shadow-lg transition-shadow flex flex-col"
                >
                  {food.imageUrl && (
                    <div className="h-40 w-full rounded-t-2xl overflow-hidden">
                      <img
                        src={food.imageUrl}
                        alt={food.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">{food.name}</h3>
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200">
                        Open
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 line-clamp-2 mb-3">{food.description}</p>
                    <div className="flex items-start space-x-2 text-xs text-gray-600 mb-2">
                      <MapPin className="w-4 h-4 text-orange-500 mt-0.5" />
                      <span>{food.address}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-600 mb-3">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-4 h-4 text-orange-500" />
                        <span>
                          {food.openTime} – {food.closeTime}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-gray-900">₹{food.price.toFixed(2)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startOrder(food)}
                      className="mt-auto px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white text-sm font-semibold rounded-lg hover:from-orange-600 hover:to-orange-700 transition-all duration-300 shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Order Now
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {orderingFood && (
            <div className="mt-6 border-t border-orange-100 pt-6">
              <h3 className="text-base font-semibold text-gray-900 mb-2">
                Confirm Order · <span className="text-orange-600">{orderingFood.name}</span>
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                Please share your details so we can coordinate delivery or pickup.
              </p>
              {orderError && <p className="text-sm text-red-500 mb-3">{orderError}</p>}
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
                  <input
                    type="text"
                    value={orderFormName}
                    onChange={(e) => setOrderFormName(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all text-sm"
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    value={orderFormPhone}
                    onChange={(e) => setOrderFormPhone(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all text-sm"
                    placeholder="+1 555 0123 456"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Delivery / Pickup Address
                  </label>
                  <textarea
                    value={orderFormAddress}
                    onChange={(e) => setOrderFormAddress(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all text-sm min-h-[90px]"
                    placeholder="Address where you want to receive this order"
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSubmitOrder}
                  disabled={orderSubmitting}
                  className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white text-sm font-semibold rounded-lg hover:from-orange-600 hover:to-orange-700 transition-all duration-300 shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {orderSubmitting ? 'Placing Order...' : 'Submit & Track Order'}
                </button>
                <button
                  type="button"
                  onClick={() => setOrderingFood(null)}
                  disabled={orderSubmitting}
                  className="text-sm font-semibold text-gray-600 hover:text-gray-900"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>

        {/* SECTION 3: Order Tracking */}
        <section
          id="active-orders-section"
          className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100"
        >
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Clock className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Active Orders</h2>
              <p className="text-sm text-gray-600">
                Follow each order as it moves from pending to completed.
              </p>
            </div>
          </div>

          {activeOrders.length === 0 ? (
            <p className="text-sm text-gray-500">You don&apos;t have any active orders right now.</p>
          ) : (
            <div className="space-y-4">
              {activeOrders.map((order) => (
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
                      Placed at {order.createdAt ?? '—'}
                    </p>
                    {order.address && (
                      <p className="text-xs text-gray-600 mt-1">
                        Address: {order.address}
                      </p>
                    )}
                    {order.volunteerName && (
                      <p className="text-xs text-gray-600 mt-1">
                        Volunteer: {order.volunteerName}
                      </p>
                    )}
                  </div>
                  <div className="md:text-right space-y-2 text-sm">
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                        order.status === 'pending'
                          ? 'bg-yellow-50 text-yellow-700 border border-yellow-200'
                          : order.status === 'picked'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : order.status === 'on_the_way'
                          ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          : 'bg-green-50 text-green-700 border border-green-200'
                      }`}
                    >
                      {statusLabel(order.status)}
                    </span>
                    <div className="flex items-center md:justify-end space-x-1 text-[11px] text-gray-500">
                      <span className={order.status !== 'pending' ? 'text-orange-600 font-semibold' : ''}>
                        Pending
                      </span>
                      <span>›</span>
                      <span className={order.status === 'picked' || order.status === 'on_the_way' || order.status === 'completed' ? 'text-orange-600 font-semibold' : ''}>
                        Picked
                      </span>
                      <span>›</span>
                      <span className={order.status === 'on_the_way' || order.status === 'completed' ? 'text-orange-600 font-semibold' : ''}>
                        On the way
                      </span>
                      <span>›</span>
                      <span className={order.status === 'completed' ? 'text-orange-600 font-semibold' : ''}>
                        Completed
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 4: Order History */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Clock className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Order History</h2>
              <p className="text-sm text-gray-600">
                Review your completed orders and past meals.
              </p>
            </div>
          </div>

          {completedOrders.length === 0 ? (
            <p className="text-sm text-gray-500">You haven&apos;t completed any orders yet.</p>
          ) : (
            <div className="space-y-4">
              {completedOrders.map((order) => (
                <div
                  key={order.id}
                  className="border border-gray-100 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 hover:bg-orange-50/40 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{order.foodName}</p>
                    <p className="text-xs text-gray-600 mt-1">
                      Completed at {order.completedAt ?? '—'}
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

        {/* SECTION 5: Saved Addresses */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <MapPin className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Saved Addresses</h2>
              <p className="text-sm text-gray-600">
                Store your favorite delivery or pickup locations for faster checkout.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-[2fr,3fr] gap-6">
            <div className="space-y-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Label
              </label>
              <input
                type="text"
                value={newAddressLabel}
                onChange={(e) => setNewAddressLabel(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all text-sm"
                placeholder="Home, Work, Friend's place"
              />
              <label className="block text-sm font-medium text-gray-700 mb-1 mt-3">
                Address
              </label>
              <textarea
                value={newAddressLine}
                onChange={(e) => setNewAddressLine(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all text-sm min-h-[90px]"
                placeholder="Apartment, street, landmark, city"
              />
              <button
                type="button"
                onClick={handleAddAddress}
                disabled={savingAddress || !newAddressLine.trim()}
                className="mt-2 w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white font-semibold py-2.5 rounded-lg hover:from-orange-600 hover:to-orange-700 transition-all duration-300 shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed text-sm"
              >
                {savingAddress ? 'Saving...' : 'Save Address'}
              </button>
            </div>

            <div className="space-y-3">
              {addresses.length === 0 ? (
                <p className="text-sm text-gray-500">
                  You don&apos;t have any saved addresses yet. Add one using the form on the left.
                </p>
              ) : (
                <div className="space-y-3">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`border rounded-xl p-4 text-sm cursor-default ${
                        selectedAddressId === addr.id
                          ? 'border-orange-300 bg-orange-50/60'
                          : 'border-gray-200 bg-white hover:bg-orange-50/40'
                      } transition-colors`}
                      onClick={() => setSelectedAddressId(addr.id)}
                    >
                      <p className="font-semibold text-gray-900 flex items-center justify-between">
                        <span>{addr.label}</span>
                        {addr.isDefault && (
                          <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200">
                            Default
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-gray-600 text-xs">{addr.line}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default UserDashboard;


