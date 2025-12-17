import { useEffect, useMemo, useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut,
  ShieldCheck,
  ClipboardList,
  Users,
  Utensils,
  MapPin,
  Clock,
  Edit,
  Trash2,
  Eye,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { Timestamp } from 'firebase/firestore';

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
  createdAt?: string;
};

type OrderStatus = 'pending' | 'picked' | 'on_the_way' | 'completed';

type Order = {
  id: string;
  foodName: string;
  userName: string;
  volunteerName?: string;
  status: OrderStatus;
  createdAt?: string;
  completedAt?: string;
  cost?: number;
};

type UserRow = {
  id: string;
  name?: string;
  email: string;
  role?: string;
  status?: 'active' | 'inactive';
  createdAt?: string;
};

type VolunteerRow = {
  id: string;
  name?: string;
  email: string;
  assignedOrdersCount?: number;
  status?: 'available' | 'busy';
};

const IMGBB_API_KEY = '10ea169ff44dce4ef763acd6f3b9a5f4';

function formatTime(value: Timestamp | string | undefined): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  return value.toDate().toLocaleString();
}

async function uploadImageToImgbb(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
    method: 'POST',
    body: formData,
  });

  const data = await res.json();
  if (!data?.success) {
    throw new Error('Image upload failed');
  }

  return data.data.url as string;
}

function AdminDashboard() {
  const navigate = useNavigate();

  const [foods, setFoods] = useState<Food[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [usersRows, setUsersRows] = useState<UserRow[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerRow[]>([]);
  const [ordersFilter, setOrdersFilter] = useState<OrderStatus | 'all'>('all');

  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [foodForm, setFoodForm] = useState({
    name: '',
    description: '',
    address: '',
    openTime: '',
    closeTime: '',
    price: '',
    status: 'open' as FoodStatus,
    imageUrl: '',
  });
  const [foodImageFile, setFoodImageFile] = useState<File | null>(null);
  const [foodSubmitting, setFoodSubmitting] = useState(false);
  const [foodError, setFoodError] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    const foodsRef = collection(db, 'foods');
    const q = query(foodsRef, orderBy('createdAt', 'desc'));
    const unsubFoods = onSnapshot(q, (snap) => {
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
          createdAt: data.createdAt,
        };
      });
      setFoods(next);
    });

    const ordersRef = collection(db, 'orders');
    const ordersQ = query(ordersRef, orderBy('createdAt', 'desc'));
    const unsubOrders = onSnapshot(ordersQ, (snap) => {
      const next: Order[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          foodName: data.foodName ?? '',
          userName: data.userName ?? '',
          volunteerName: data.volunteerName,
          status: (data.status ?? 'pending') as OrderStatus,
          createdAt: formatTime(data.createdAt),
          completedAt: formatTime(data.completedAt),
          cost: data.cost,
        };
      });
      setOrders(next);
    });

    const usersRef = collection(db, 'users');
    const unsubUsers = onSnapshot(usersRef, (snap) => {
      const next: UserRow[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          name: data.name,
          email: data.email ?? '',
          role: data.role,
          status: (data.status ?? 'active') as 'active' | 'inactive',
          createdAt: data.createdAt,
        };
      });
      setUsersRows(next);
    });

    const volunteersRef = collection(db, 'deliveryPartners');
    const unsubVolunteers = onSnapshot(volunteersRef, (snap) => {
      const next: VolunteerRow[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          name: data.name,
          email: data.email ?? '',
          assignedOrdersCount: data.assignedOrdersCount ?? 0,
          status: (data.status ?? 'available') as 'available' | 'busy',
        };
      });
      setVolunteers(next);
    });

    return () => {
      unsubFoods();
      unsubOrders();
      unsubUsers();
      unsubVolunteers();
    };
  }, []);

  const filteredOrders = useMemo(() => {
    if (ordersFilter === 'all') return orders;
    return orders.filter((o) => o.status === ordersFilter);
  }, [orders, ordersFilter]);

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  const resetFoodForm = () => {
    setEditingFoodId(null);
    setFoodForm({
      name: '',
      description: '',
      address: '',
      openTime: '',
      closeTime: '',
      price: '',
      status: 'open',
      imageUrl: '',
    });
    setFoodImageFile(null);
    setFoodError(null);
  };

  const handleFoodSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFoodError(null);
    setFoodSubmitting(true);

    try {
      let imageUrl = foodForm.imageUrl;

      if (foodImageFile) {
        imageUrl = await uploadImageToImgbb(foodImageFile);
      }

      const payload = {
        name: foodForm.name,
        description: foodForm.description,
        address: foodForm.address,
        openTime: foodForm.openTime,
        closeTime: foodForm.closeTime,
        price: Number(foodForm.price) || 0,
        status: foodForm.status,
        imageUrl,
        createdAt: foodForm.createdAt ?? new Date().toISOString(),
      } as any;

      if (editingFoodId) {
        await updateDoc(doc(db, 'foods', editingFoodId), payload);
      } else {
        await addDoc(collection(db, 'foods'), payload);
      }

      resetFoodForm();
    } catch (err: any) {
      setFoodError(err.message ?? 'Failed to save food. Please try again.');
    } finally {
      setFoodSubmitting(false);
    }
  };

  const handleEditFood = (food: Food) => {
    setEditingFoodId(food.id);
    setFoodForm({
      name: food.name,
      description: food.description,
      address: food.address,
      openTime: food.openTime,
      closeTime: food.closeTime,
      price: String(food.price),
      status: food.status,
      imageUrl: food.imageUrl ?? '',
    });
    setFoodImageFile(null);
    setFoodError(null);
  };

  const handleDeleteFood = async (id: string) => {
    const confirmed = window.confirm('Are you sure you want to delete this food item?');
    if (!confirmed) return;
    await deleteDoc(doc(db, 'foods', id));
    if (editingFoodId === id) {
      resetFoodForm();
    }
  };

  const toggleFoodStatus = async (food: Food) => {
    const nextStatus: FoodStatus = food.status === 'open' ? 'closed' : 'open';
    await updateDoc(doc(db, 'foods', food.id), { status: nextStatus });
  };

  const handleUpdateOrderStatus = async (order: Order, status: OrderStatus) => {
    await updateDoc(doc(db, 'orders', order.id), {
      status,
      completedAt: status === 'completed' ? new Date().toISOString() : order.completedAt ?? null,
    });
  };

  const handleToggleUserStatus = async (userRow: UserRow) => {
    const nextStatus = userRow.status === 'inactive' ? 'active' : 'inactive';
    await updateDoc(doc(db, 'users', userRow.id), { status: nextStatus });
  };

  const handleVolunteerStatusChange = async (volunteer: VolunteerRow, status: 'available' | 'busy') => {
    await updateDoc(doc(db, 'deliveryPartners', volunteer.id), { status });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-50">
      <header className="py-6 px-6 flex items-center justify-between max-w-6xl mx-auto">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-sm text-gray-600">Manage orders, users, and deliveries</p>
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
        {/* Top summary cards */}
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <ClipboardList className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Orders Overview</h2>
            <p className="text-sm text-gray-600 mb-4">
              Monitor all incoming orders and keep track of their current status.
            </p>
            <p className="text-xs text-gray-500">
              Active orders:{' '}
              <span className="font-semibold text-orange-600">
                {orders.filter((o) => o.status !== 'completed').length}
              </span>
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <Users className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Users</h2>
            <p className="text-sm text-gray-600 mb-4">
              Quickly review customers, volunteers, and their account status.
            </p>
            <p className="text-xs text-gray-500">
              Total users:{' '}
              <span className="font-semibold text-orange-600">{usersRows.length}</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5 text-orange-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Menu Items</h2>
            <p className="text-sm text-gray-600 mb-4">
              Manage all available meals, their pricing, and availability.
            </p>
            <p className="text-xs text-gray-500">
              Active foods:{' '}
              <span className="font-semibold text-orange-600">
                {foods.filter((f) => f.status === 'open').length}
              </span>
            </p>
          </div>
        </div>

        {/* SECTION 1: Create New Food */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <Utensils className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Create New Food</h2>
                <p className="text-sm text-gray-600">
                  Add a new item to your FoodFlow menu and control its availability.
                </p>
              </div>
            </div>
            {editingFoodId && (
              <button
                type="button"
                onClick={resetFoodForm}
                className="text-xs font-semibold text-orange-600 hover:text-orange-700"
              >
                Clear editing
              </button>
            )}
          </div>

          <form onSubmit={handleFoodSubmit} className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Food Name</label>
                <input
                  type="text"
                  value={foodForm.name}
                  onChange={(e) => setFoodForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  placeholder="Grilled Veggie Bowl"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Address / Pickup Location</label>
                <input
                  type="text"
                  value={foodForm.address}
                  onChange={(e) => setFoodForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  placeholder="123 Main Street, Downtown"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Open Time</label>
                  <input
                    type="time"
                    value={foodForm.openTime}
                    onChange={(e) => setFoodForm((f) => ({ ...f, openTime: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Close Time</label>
                  <input
                    type="time"
                    value={foodForm.closeTime}
                    onChange={(e) => setFoodForm((f) => ({ ...f, closeTime: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Cost / Price</label>
                  <input
                    type="number"
                    min={0}
                    value={foodForm.price}
                    onChange={(e) => setFoodForm((f) => ({ ...f, price: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                    placeholder="12.99"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Availability</label>
                  <select
                    value={foodForm.status}
                    onChange={(e) => setFoodForm((f) => ({ ...f, status: e.target.value as FoodStatus }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all bg-white"
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={foodForm.description}
                  onChange={(e) => setFoodForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all min-h-[120px]"
                  placeholder="Fresh veggies, grilled to perfection and served with herbed rice."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Food Image</label>
                <div className="flex items-center space-x-4">
                  <label className="px-4 py-2 bg-orange-50 text-orange-700 border border-orange-200 rounded-lg text-sm font-semibold cursor-pointer hover:bg-orange-100 transition-colors">
                    Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setFoodImageFile(file);
                        }
                      }}
                    />
                  </label>
                  {foodImageFile && (
                    <span className="text-xs text-gray-600 truncate max-w-[160px]">{foodImageFile.name}</span>
                  )}
                </div>
                {(foodImageFile || foodForm.imageUrl) && (
                  <div className="mt-4 flex items-center space-x-3">
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-gray-100 shadow">
                      <img
                        src={foodImageFile ? URL.createObjectURL(foodImageFile) : foodForm.imageUrl}
                        alt="Food preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="text-xs text-gray-500">Preview of the image that will be saved with this food.</p>
                  </div>
                )}
              </div>

              {foodError && <p className="text-sm text-red-500">{foodError}</p>}

              <button
                type="submit"
                disabled={foodSubmitting}
                className="w-full mt-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white font-semibold py-3 rounded-lg hover:from-orange-600 hover:to-orange-700 transition-all duration-300 shadow-lg hover:shadow-xl disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {editingFoodId ? (foodSubmitting ? 'Updating Food...' : 'Update Food') : foodSubmitting ? 'Creating...' : 'Create Food'}
              </button>
            </div>
          </form>
        </section>

        {/* SECTION 2: Manage Foods */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <MapPin className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Manage Foods</h2>
                <p className="text-sm text-gray-600">
                  Edit, disable, or remove foods from your active menu.
                </p>
              </div>
            </div>
          </div>

          {foods.length === 0 ? (
            <p className="text-sm text-gray-500">No foods have been created yet.</p>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="min-w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-500">
                    <th className="py-3 px-4 font-medium">Food</th>
                    <th className="py-3 px-4 font-medium">Address</th>
                    <th className="py-3 px-4 font-medium">Time</th>
                    <th className="py-3 px-4 font-medium">Cost</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {foods.map((food) => (
                    <tr key={food.id} className="border-b border-gray-50 hover:bg-orange-50/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3">
                          {food.imageUrl && (
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                              <img src={food.imageUrl} alt={food.name} className="w-full h-full object-cover" />
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-gray-900">{food.name}</p>
                            <p className="text-xs text-gray-500 line-clamp-1">{food.description}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-700">{food.address}</td>
                      <td className="py-3 px-4 text-gray-700">
                        <div className="flex items-center space-x-2">
                          <Clock className="w-4 h-4 text-orange-500" />
                          <span>
                            {food.openTime} – {food.closeTime}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-900 font-semibold">₹{food.price.toFixed(2)}</td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleFoodStatus(food)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                            food.status === 'open'
                              ? 'bg-green-50 text-green-700 border-green-200'
                              : 'bg-gray-100 text-gray-600 border-gray-200'
                          }`}
                        >
                          {food.status === 'open' ? 'Open' : 'Closed'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => handleEditFood(food)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-orange-50 text-orange-600 hover:bg-orange-100"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFood(food.id)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-red-50 text-red-600 hover:bg-red-100"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* SECTION 3: Orders Management */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Orders Management</h2>
                <p className="text-sm text-gray-600">Review, filter, and update live orders.</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-xs text-gray-600">
              <span>Filter:</span>
              <select
                value={ordersFilter}
                onChange={(e) => setOrdersFilter(e.target.value as any)}
                className="px-3 py-1 border border-gray-300 rounded-full text-xs bg-white focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              >
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="picked">Picked</option>
                <option value="on_the_way">On the way</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <p className="text-sm text-gray-500">No orders to display yet.</p>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="min-w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-500">
                    <th className="py-3 px-4 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Volunteer</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Time</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="border-b border-gray-50 hover:bg-orange-50/40 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-gray-900">#{order.id.slice(0, 7)}</p>
                        <p className="text-xs text-gray-500">{order.foodName}</p>
                      </td>
                      <td className="py-3 px-4 text-gray-700">{order.userName}</td>
                      <td className="py-3 px-4 text-gray-700">{order.volunteerName ?? '—'}</td>
                      <td className="py-3 px-4">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleUpdateOrderStatus(order, e.target.value as OrderStatus)
                          }
                          className="px-3 py-1 border border-gray-300 rounded-full text-xs bg-white focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                        >
                          <option value="pending">Pending</option>
                          <option value="picked">Picked</option>
                          <option value="on_the_way">On the way</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-gray-700 text-xs">
                        {order.createdAt ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-orange-50 text-orange-600 hover:bg-orange-100"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selectedOrder && (
            <div className="mt-4 rounded-xl border border-orange-100 bg-orange-50/60 p-4 text-xs text-gray-700">
              <div className="flex items-center justify-between mb-2">
                <p className="font-semibold text-gray-900">
                  Order #{selectedOrder.id} · {selectedOrder.foodName}
                </p>
                <button
                  type="button"
                  className="text-orange-600 hover:text-orange-700 font-semibold"
                  onClick={() => setSelectedOrder(null)}
                >
                  Close
                </button>
              </div>
              <p>User: {selectedOrder.userName}</p>
              <p>Volunteer: {selectedOrder.volunteerName ?? 'Not assigned'}</p>
              <p>Status: {selectedOrder.status}</p>
              <p>Created: {selectedOrder.createdAt ?? '—'}</p>
              {selectedOrder.completedAt && <p>Completed: {selectedOrder.completedAt}</p>}
              {selectedOrder.cost != null && <p>Cost: ₹{selectedOrder.cost.toFixed(2)}</p>}
            </div>
          )}
        </section>

        {/* SECTION 4: Users Management */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Users</h2>
              <p className="text-sm text-gray-600">View and manage FoodFlow accounts.</p>
            </div>
          </div>

          {usersRows.length === 0 ? (
            <p className="text-sm text-gray-500">No users found yet.</p>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="min-w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-500">
                    <th className="py-3 px-4 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Created</th>
                    <th className="py-3 px-4 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {usersRows.map((u) => (
                    <tr key={u.id} className="border-b border-gray-50 hover:bg-orange-50/40 transition-colors">
                      <td className="py-3 px-4 text-gray-900">
                        <p className="font-semibold">{u.name ?? '—'}</p>
                      </td>
                      <td className="py-3 px-4 text-gray-700">{u.email}</td>
                      <td className="py-3 px-4 text-gray-700 capitalize">{u.role ?? '—'}</td>
                      <td className="py-3 px-4 text-gray-700 text-xs">{u.createdAt ?? '—'}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                            u.status === 'active'
                              ? 'bg-green-50 text-green-700 border-green-200'
                              : 'bg-gray-100 text-gray-600 border-gray-200'
                          }`}
                        >
                          {u.status === 'active' ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* SECTION 5: Volunteer Management */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <MapPin className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Volunteers</h2>
              <p className="text-sm text-gray-600">
                See all delivery partners and their current workload.
              </p>
            </div>
          </div>

          {volunteers.length === 0 ? (
            <p className="text-sm text-gray-500">No volunteers registered yet.</p>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="min-w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-500">
                    <th className="py-3 px-4 font-medium">Volunteer</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Assigned Orders</th>
                    <th className="py-3 px-4 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {volunteers.map((v) => (
                    <tr key={v.id} className="border-b border-gray-50 hover:bg-orange-50/40 transition-colors">
                      <td className="py-3 px-4 text-gray-900 font-semibold">{v.name ?? '—'}</td>
                      <td className="py-3 px-4 text-gray-700">{v.email}</td>
                      <td className="py-3 px-4 text-gray-700">
                        {v.assignedOrdersCount ?? 0}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <select
                          value={v.status ?? 'available'}
                          onChange={(e) =>
                            handleVolunteerStatusChange(v, e.target.value as 'available' | 'busy')
                          }
                          className="px-3 py-1 border border-gray-300 rounded-full text-xs bg-white focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                        >
                          <option value="available">Available</option>
                          <option value="busy">Busy</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* SECTION 6: Orders History */}
        <section className="bg-white rounded-2xl shadow-lg p-6 border border-orange-100">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Clock className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Order History</h2>
              <p className="text-sm text-gray-600">
                Read-only view of completed orders for quick auditing.
              </p>
            </div>
          </div>

          {orders.filter((o) => o.status === 'completed').length === 0 ? (
            <p className="text-sm text-gray-500">No completed orders yet.</p>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="min-w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-500">
                    <th className="py-3 px-4 font-medium">Food</th>
                    <th className="py-3 px-4 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Volunteer</th>
                    <th className="py-3 px-4 font-medium">Completed At</th>
                    <th className="py-3 px-4 font-medium">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {orders
                    .filter((o) => o.status === 'completed')
                    .map((order) => (
                      <tr
                        key={order.id}
                        className="border-b border-gray-50 hover:bg-orange-50/40 transition-colors"
                      >
                        <td className="py-3 px-4 text-gray-900">{order.foodName}</td>
                        <td className="py-3 px-4 text-gray-700">{order.userName}</td>
                        <td className="py-3 px-4 text-gray-700">{order.volunteerName ?? '—'}</td>
                        <td className="py-3 px-4 text-gray-700 text-xs">
                          {order.completedAt ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-gray-900 font-semibold">
                          {order.cost != null ? `₹${order.cost.toFixed(2)}` : '—'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default AdminDashboard;


