import { useNavigate } from 'react-router-dom';
import { Clock, MapPin, Utensils, ChefHat } from 'lucide-react';

function Home() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white">
      <header className="py-6 px-4 bg-white shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
              <ChefHat className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-gray-900">FoodFlow</span>
          </div>
          <button
            onClick={() => navigate('/login-selection')}
            className="px-6 py-2 bg-orange-500 text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors"
          >
            Login
          </button>
        </div>
      </header>

      <section className="py-20 px-4 bg-gradient-to-br from-orange-50 to-white">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6 leading-tight">
              Order food.
              <br />
              <span className="text-orange-500">Track delivery.</span>
              <br />
              Eat fresh.
            </h1>
            <p className="text-xl text-gray-600 mb-8 leading-relaxed">
              Experience seamless food ordering with real-time delivery tracking. From your favorite restaurants to your table in minutes.
            </p>
            <button
              onClick={() => navigate('/login-selection')}
              className="px-8 py-4 bg-orange-500 text-white text-lg font-semibold rounded-lg hover:bg-orange-600 transition-all duration-300 shadow-lg hover:shadow-xl"
            >
              Get Started
            </button>
          </div>
          <div className="relative">
            <img
              src="https://images.pexels.com/photos/1410235/pexels-photo-1410235.jpeg?auto=compress&cs=tinysrgb&w=600"
              alt="Food ordering"
              className="rounded-2xl shadow-2xl object-cover h-96 w-full"
            />
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl font-bold text-gray-900 text-center mb-16">
            Why Choose FoodFlow?
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-gradient-to-br from-orange-50 to-white border border-orange-100 rounded-2xl p-8 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center mb-6">
                <Utensils className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Easy Food Ordering
              </h3>
              <p className="text-gray-600 leading-relaxed">
                Browse thousands of restaurants and dishes. Order your favorites with just a few taps. Simple, fast, and convenient.
              </p>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-white border border-orange-100 rounded-2xl p-8 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center mb-6">
                <MapPin className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Live Order Tracking
              </h3>
              <p className="text-gray-600 leading-relaxed">
                Track your order in real-time. Know exactly when your food will arrive with minute-by-minute updates.
              </p>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-white border border-orange-100 rounded-2xl p-8 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center mb-6">
                <Clock className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Fast & Reliable Delivery
              </h3>
              <p className="text-gray-600 leading-relaxed">
                Our professional delivery partners ensure your food arrives hot and fresh. Guaranteed satisfaction every time.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-gradient-to-r from-orange-500 to-orange-600">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div className="relative">
              <img
                src="https://i.ibb.co/39Rz4Mg9/dum-handi-chicken-biryani-is-prepared-earthen-clay-pot-called-haandi-popular-indian-non-vegetarian.jpg"
                alt="Delivery tracking"
                className="rounded-2xl shadow-2xl object-cover h-72 md:h-80 w-full"
              />
            </div>
            <div>
              <h2 className="text-4xl font-bold text-white mb-6">
                Real-Time Delivery Tracking
              </h2>
              <p className="text-lg text-orange-50 mb-8 leading-relaxed">
                Our advanced tracking system keeps you informed at every step. See your delivery partner's location, estimated arrival time, and order status all in one place.
              </p>
              <button
                onClick={() => navigate('/login-selection')}
                className="px-8 py-3 bg-white text-orange-600 font-semibold rounded-lg hover:bg-orange-50 transition-all duration-300"
              >
                Start Ordering Now
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-4xl font-bold text-gray-900 mb-6">
                Fresh From Your Favorite Restaurants
              </h2>
              <p className="text-lg text-gray-600 mb-8 leading-relaxed">
                Partner with restaurants you love. Order from your trusted favorites and discover new cuisines. Every meal is prepared fresh and delivered with care.
              </p>
              <div className="flex items-center space-x-4">
                <div>
                  <p className="text-3xl font-bold text-orange-500">500+</p>
                  <p className="text-gray-600">Partner Restaurants</p>
                </div>
                <div className="w-px h-12 bg-gray-300"></div>
                <div>
                  <p className="text-3xl font-bold text-orange-500">50k+</p>
                  <p className="text-gray-600">Happy Users</p>
                </div>
              </div>
            </div>
            <div className="relative">
              <img
                src="https://images.pexels.com/photos/1624487/pexels-photo-1624487.jpeg?auto=compress&cs=tinysrgb&w=600"
                alt="Fresh food"
                className="rounded-2xl shadow-2xl object-cover h-96 w-full"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-gray-50">
        <div className="max-w-7xl mx-auto text-center">
          <h2 className="text-4xl font-bold text-gray-900 mb-6">
            Ready to order?
          </h2>
          <p className="text-xl text-gray-600 mb-12 max-w-2xl mx-auto">
            Join thousands of satisfied customers enjoying delicious meals delivered right to their door.
          </p>
          <button
            onClick={() => navigate('/login-selection')}
            className="px-10 py-4 bg-orange-500 text-white text-lg font-semibold rounded-lg hover:bg-orange-600 transition-all duration-300 shadow-lg hover:shadow-xl"
          >
            Get Started Now
          </button>
        </div>
      </section>

      <footer className="py-8 px-4 bg-gray-900 text-gray-400">
        <div className="max-w-7xl mx-auto text-center">
          <p>© 2024 FoodFlow. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export default Home;
