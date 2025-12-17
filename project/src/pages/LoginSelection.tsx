import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, User, Truck } from 'lucide-react';

function LoginSelection() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-amber-50 flex flex-col">
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-4xl w-full">
          <button
            onClick={() => navigate('/')}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-12 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Home
          </button>

          <div className="text-center mb-16">
            <h1 className="text-5xl font-bold text-gray-900 mb-4">Select Your Role</h1>
            <p className="text-xl text-gray-600">Choose how you'd like to access FoodFlow</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <button
              onClick={() => navigate('/admin/login')}
              className="group relative bg-white rounded-2xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100"
            >
              <div className="flex flex-col items-center space-y-4">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <ShieldCheck className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-2xl font-semibold text-gray-900">
                  Admin Login
                </h3>
                <p className="text-gray-500 text-sm text-center">
                  Manage orders, users, and delivery operations
                </p>
              </div>
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 opacity-0 group-hover:opacity-5 transition-opacity duration-300"></div>
            </button>

            <button
              onClick={() => navigate('/user/login')}
              className="group relative bg-white rounded-2xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100"
            >
              <div className="flex flex-col items-center space-y-4">
                <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <User className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-2xl font-semibold text-gray-900">
                  User Login
                </h3>
                <p className="text-gray-500 text-sm text-center">
                  Browse menus, place orders, and track deliveries
                </p>
              </div>
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-green-500 to-green-600 opacity-0 group-hover:opacity-5 transition-opacity duration-300"></div>
            </button>

            <button
              onClick={() => navigate('/delivery/login')}
              className="group relative bg-white rounded-2xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100"
            >
              <div className="flex flex-col items-center space-y-4">
                <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <Truck className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-2xl font-semibold text-gray-900">
                  Delivery Boy Login
                </h3>
                <p className="text-gray-500 text-sm text-center">
                  Accept deliveries and update order status
                </p>
              </div>
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 opacity-0 group-hover:opacity-5 transition-opacity duration-300"></div>
            </button>
          </div>
        </div>
      </div>

      <footer className="py-6 text-center text-gray-500 text-sm">
        Demo Food Delivery App
      </footer>
    </div>
  );
}

export default LoginSelection;
