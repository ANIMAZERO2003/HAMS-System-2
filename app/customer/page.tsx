"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Leaf,
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Menu,
  User,
  CheckCircle,
  Star,
  MapPin,
  Heart,
  Phone,
  Mail,
  Plus,
  Minus,
  Trash2,
  X,
  FileText,
  Clock,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown"

export default function CustomerDashboard() {
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [activeSection, setActiveSection] = useState("dashboard")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [cart, setCart] = useState<any[]>([])
  const [cartSidebarOpen, setCartSidebarOpen] = useState(false)
  const [cartTotal, setCartTotal] = useState(0)
  const [harvestProducts, setHarvestProducts] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [filters, setFilters] = useState({
    category: 'all',
    gsd: 'all',
    priceRange: '',
    sortBy: 'newest',
    organic: false
  })
  const [customerOrders, setCustomerOrders] = useState<any[]>([])
  const [totalOrders, setTotalOrders] = useState(0)
  const [totalSpent, setTotalSpent] = useState(0)

  const router = useRouter()

  useEffect(() => {
    checkAuth()
    loadHarvestProducts()
    loadCustomerOrders()
  }, [])

  const checkAuth = () => {
    const user = JSON.parse(localStorage.getItem("hams_user") || "{}")
    if (!user.fullName || !user.phone || user.role !== "customer") {
      router.push("/")
      return
    }
    setCurrentUser(user)
  }

  const loadHarvestProducts = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams()
      if (filters.category !== 'all') params.append('category', filters.category)
      if (filters.gsd !== 'all') params.append('gsd', filters.gsd)
      if (filters.organic) params.append('organic', 'true')
      
      const response = await fetch(`/api/marketplace/products?${params}`)
      const data = await response.json()
      
      if (data.success) {
        setHarvestProducts(data.data)
      }
    } catch (error) {
      console.error('Error loading harvest products:', error)
      showSuccess('Error loading products')
    } finally {
      setIsLoading(false)
    }
  }

  const loadCustomerOrders = async () => {
    const user = JSON.parse(localStorage.getItem("hams_user") || "{}")
    if (!user.id) return
    
    try {
      const response = await fetch(`/api/marketplace/purchase?customerId=${user.id}`)
      const data = await response.json()
      
      if (data.success) {
        // Group sales by order number
        const ordersMap = new Map()
        let total = 0
        data.data?.forEach((sale: any) => {
          const orderNumber = sale.order_number
          if (!ordersMap.has(orderNumber)) {
            ordersMap.set(orderNumber, {
              id: sale.id,
              orderNumber: orderNumber,
              transactionDate: sale.transaction_date,
              items: [],
              totalAmount: 0,
              orderStatus: sale.order_status,
              paymentStatus: sale.payment_status
            })
          }
          const order = ordersMap.get(orderNumber)
          order.items.push({
            productName: sale.productName,
            farmerName: sale.farmerName,
            quantity: sale.quantity,
            unitPrice: sale.unit_price_lkr,
            totalPrice: sale.total_amount_lkr
          })
          order.totalAmount += sale.total_amount_lkr
          total += sale.total_amount_lkr
        })
        setCustomerOrders(Array.from(ordersMap.values()))
        setTotalOrders(ordersMap.size)
        setTotalSpent(total)
      }
    } catch (error) {
      console.error("Error loading orders:", error)
    }
  }

  const handlePurchase = async () => {
    if (cart.length === 0) {
      showSuccess('Your cart is empty!')
      return
    }

    try {
      const purchaseData = {
        customer: {
          id: currentUser?.fullName || 'customer001',
          name: currentUser?.fullName || 'Customer User',
          phone: currentUser?.phone || '+94770000000',
          email: currentUser?.email || 'customer@example.com'
        },
        items: cart.map(item => ({
          productId: item.productId || `product_${item.product}`,
          productName: item.product,
          farmerId: item.farmerId || 'farmer001',
          farmerName: item.farmerName || 'Farmer Name',
          quantity: item.quantity,
          unitPrice: item.price,
          totalPrice: item.price * item.quantity
        })),
        totalAmount: getCartTotal(),
        paymentMethod: 'cash',
        deliveryAddress: 'Customer Address',
        specialInstructions: 'Handle with care'
      }

      const response = await fetch('/api/marketplace/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(purchaseData)
      })

      const data = await response.json()

      if (data.success) {
        showSuccess('Purchase completed successfully! Farmers have been notified.')
        clearCart()
        setCartSidebarOpen(false)
      } else {
        showSuccess('Purchase failed: ' + data.error)
      }
    } catch (error) {
      console.error('Purchase error:', error)
      showSuccess('Error processing purchase')
    }
  }

  const showSuccess = (message: string) => {
    setSuccessMessage(message)
    setTimeout(() => setSuccessMessage(""), 3000)
  }

  // Enhanced cart management
  const addToCart = (product: any) => {
    const existingItem = cart.find(item => item.productName === product.productName && item.farmerId === product.farmerId)
    if (existingItem) {
      updateCartQuantity(product.productName, existingItem.quantity + 1)
    } else {
      const newItem = { 
        id: Date.now(), 
        productName: product.productName,
        farmerName: product.farmerName,
        farmerId: product.farmerId,
        price: product.unitPrice, 
        quantity: 1,
        unit: product.unit,
        qualityGrade: product.qualityGrade,
        productId: product.id
      }
      setCart([...cart, newItem])
      showSuccess(`${product.productName} added to cart!`)
    }
  }

  const updateCartQuantity = (productName: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(productName)
      return
    }
    
    setCart(cart.map(item => 
      item.productName === productName 
        ? { ...item, quantity: newQuantity }
        : item
    ))
  }

  const removeFromCart = (productName: string) => {
    setCart(cart.filter(item => item.productName !== productName))
    showSuccess(`${productName} removed from cart`)
  }

  const clearCart = () => {
    setCart([])
    showSuccess('Cart cleared')
  }

  const getCartTotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0)
  }

  const proceedToCheckout = () => {
    if (cart.length === 0) {
      showSuccess('Your cart is empty!')
      return
    }
    handlePurchase()
  }

  const logout = () => {
    localStorage.removeItem("hams_user")
    router.push("/")
  }

  const sampleProducts = []

  const sampleFarmers = [
    {
      id: 1,
      name: "Sunil Perera",
      specialty: "Organic Rice Specialist",
      location: "Kandy - GSD 45",
      rating: 4.8,
      reviews: 24,
      products: 8,
    },
    {
      id: 2,
      name: "Kamala Silva",
      specialty: "Vegetable Farmer",
      location: "Matale - GSD 67",
      rating: 4.6,
      reviews: 18,
      products: 12,
    },
  ]

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Success Message */}
      {successMessage && (
        <div className="fixed top-4 right-4 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg z-50 flex items-center">
          <CheckCircle className="h-5 w-5 mr-2" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Cart Sidebar */}
      {cartSidebarOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-black bg-opacity-50" onClick={() => setCartSidebarOpen(false)}></div>
          <div className="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-xl">
            <div className="flex h-full flex-col">
              {/* Cart Header */}
              <div className="flex items-center justify-between border-b px-6 py-4">
                <h2 className="text-lg font-semibold">Shopping Cart</h2>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setCartSidebarOpen(false)}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {/* Cart Items */}
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {cart.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <ShoppingCart className="h-16 w-16 text-gray-300 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Your cart is empty</h3>
                    <p className="text-gray-500 mb-4">Add some products to get started!</p>
                    <Button onClick={() => {
                      setCartSidebarOpen(false)
                      setActiveSection("marketplace")
                    }}>
                      Browse Products
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {cart.map((item) => (
                      <div key={item.id} className="flex items-center space-x-4 border-b pb-4">
                        <div className="flex-1">
                          <h4 className="font-medium">{item.productName}</h4>
                          <p className="text-sm text-gray-500">by {item.farmerName}</p>
                          <p className="text-sm text-gray-500">Rs. {item.price}/{item.unit} • Grade {item.qualityGrade}</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateCartQuantity(item.productName, item.quantity - 1)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 text-center">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateCartQuantity(item.productName, item.quantity + 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">Rs. {(item.price * item.quantity).toLocaleString()}</p>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFromCart(item.productName)}
                            className="text-red-600 hover:text-red-800 p-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cart Footer */}
              {cart.length > 0 && (
                <div className="border-t px-6 py-4">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-lg font-semibold">Total: Rs. {getCartTotal().toLocaleString()}</span>
                  </div>
                  <div className="space-y-2">
                    <Button 
                      className="w-full" 
                      onClick={proceedToCheckout}
                    >
                      Proceed to Checkout
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full" 
                      onClick={clearCart}
                    >
                      Clear Cart
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-lg transform ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 transition-transform duration-200`}
      >
        <div className="flex items-center justify-center h-16 border-b">
          <Leaf className="h-8 w-8 text-green-600 mr-2" />
          <span className="text-xl font-bold">HAMS Customer</span>
        </div>
        <nav className="mt-8">
          <button
            onClick={() => setActiveSection("dashboard")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "dashboard" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <LayoutDashboard className="h-5 w-5 mr-3" />
            Dashboard
          </button>
          <button
            onClick={() => setActiveSection("marketplace")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "marketplace" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <ShoppingCart className="h-5 w-5 mr-3" />
            Marketplace
          </button>
          <button
            onClick={() => setActiveSection("orders")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "orders" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <FileText className="h-5 w-5 mr-3" />
            My Orders
            {customerOrders.length > 0 && (
              <span className="ml-auto bg-white text-green-600 px-2 py-0.5 rounded-full text-xs font-medium">
                {customerOrders.length}
              </span>
            )}
          </button>
        </nav>
      </div>

      {/* Main Content */}
      <div className="lg:ml-64">
        {/* Top Navigation */}
        <header className="bg-white shadow-sm border-b">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center">
              <Button variant="ghost" size="sm" className="lg:hidden mr-4" onClick={() => setSidebarOpen(!sidebarOpen)}>
                <Menu className="h-6 w-6" />
              </Button>
              <h1 className="text-2xl font-bold text-gray-900">Customer Dashboard</h1>
            </div>
            <div className="flex items-center space-x-4">
              <NotificationDropdown 
                userId={currentUser?.fullName?.replace(/\s+/g, '_').toLowerCase() || 'customer001'} 
                userRole="customer"
              />
              <Button 
                className="flex items-center" 
                onClick={() => setCartSidebarOpen(true)}
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                Cart ({cart.length}) • Rs. {getCartTotal().toLocaleString()}
              </Button>
              <div className="flex items-center space-x-2">
                <div className="h-8 w-8 bg-green-100 rounded-full flex items-center justify-center">
                  <User className="h-4 w-4 text-green-600" />
                </div>
                <span className="text-sm font-medium">{currentUser?.fullName || "Customer User"}</span>
                <Button variant="ghost" size="sm" onClick={logout} className="text-red-600 hover:text-red-800">
                  Logout
                </Button>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="p-6">
          {/* Dashboard Section */}
          {activeSection === "dashboard" && (
            <div>
              {/* Welcome Message */}
              <div className="bg-gradient-to-r from-green-500 to-blue-500 text-white rounded-xl p-8 mb-8">
                <h2 className="text-3xl font-bold mb-2">Welcome to HAMS Marketplace!</h2>
                <p className="text-lg opacity-90">
                  Discover fresh, locally-grown products directly from farmers across all Grama Sewa Divisions.
                </p>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Total Orders</p>
                        <p className="text-3xl font-bold text-gray-900">{totalOrders}</p>
                        <p className="text-sm text-green-600">+{totalOrders} this month</p>
                      </div>
                      <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                        <ShoppingCart className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Active Orders</p>
                        <p className="text-3xl font-bold text-gray-900">{customerOrders.filter(o => o.orderStatus === 'confirmed').length}</p>
                        <p className="text-sm text-blue-600">In progress</p>
                      </div>
                      <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                        <Package className="h-6 w-6 text-green-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Favorite Farmers</p>
                        <p className="text-3xl font-bold text-gray-900">0</p>
                        <p className="text-sm text-gray-600">Following</p>
                      </div>
                      <div className="h-12 w-12 bg-red-100 rounded-lg flex items-center justify-center">
                        <Heart className="h-6 w-6 text-red-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Total Spent</p>
                        <p className="text-3xl font-bold text-gray-900">Rs. {totalSpent.toLocaleString()}</p>
                        <p className="text-sm text-orange-600">This year</p>
                      </div>
                      <div className="h-12 w-12 bg-orange-100 rounded-lg flex items-center justify-center">
                        <span className="text-orange-600 font-bold">Rs</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Featured Products */}
              <Card className="mb-8">
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <CardTitle>Featured Products from Local GSDs</CardTitle>
                    <Button variant="ghost" onClick={() => setActiveSection("marketplace")}>
                      View All →
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {harvestProducts.filter(p => p.featured).slice(0, 3).map((product) => (
                      <div
                        key={product.id}
                        className="border rounded-lg overflow-hidden hover:shadow-lg transition-shadow"
                      >
                        <div className="aspect-square bg-gray-200 flex items-center justify-center relative">
                          <span className="text-4xl">🌾</span>
                          {product.organicCertified && (
                            <span className="absolute top-2 right-2 px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded">
                              Organic
                            </span>
                          )}
                          {product.featured && (
                            <span className="absolute top-2 left-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded">
                              Featured
                            </span>
                          )}
                        </div>
                        <div className="p-4">
                          <div className="flex justify-between items-start mb-2">
                            <h4 className="font-semibold">{product.productName}</h4>
                            <span className="text-xs px-2 py-1 bg-yellow-100 text-yellow-800 rounded">
                              Grade {product.qualityGrade}
                            </span>
                          </div>
                          <div className="flex items-center space-x-1 mb-2">
                            <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                            <span className="text-sm">{product.farmerRating}</span>
                          </div>
                          <div className="flex items-center text-sm text-gray-600 mb-2">
                            <MapPin className="h-4 w-4 mr-1" />
                            {product.gsdLocation}
                          </div>
                          <p className="text-sm text-gray-600 mb-3">by {product.farmerName}</p>
                          <div className="flex justify-between items-center">
                            <div>
                              <span className="text-lg font-bold text-green-600">Rs. {product.unitPrice}</span>
                              <span className="text-sm text-gray-500">/{product.unit}</span>
                            </div>
                            <Button
                              size="sm"
                              onClick={() => addToCart(product)}
                              disabled={!product.inStock}
                            >
                              {product.inStock ? "Add to Cart" : "Out of Stock"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {harvestProducts.filter(p => p.featured).length === 0 && (
                      <div className="col-span-full text-center py-8">
                        <p className="text-gray-500">No featured products available at the moment.</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Marketplace Section */}
          {activeSection === "marketplace" && (
            <div>
              <h2 className="text-2xl font-bold mb-6">Marketplace - All GSDs</h2>

              {/* Search and Filters */}
              <Card className="mb-8">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="flex-1 relative">
                      <Input placeholder="Search for products, farmers, or locations..." className="pl-10" />
                      <ShoppingCart className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    </div>
                    <Button>Search</Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <Label>Category</Label>
                      <Select>
                        <SelectTrigger>
                          <SelectValue placeholder="All Categories" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="rice">Rice</SelectItem>
                          <SelectItem value="vegetables">Vegetables</SelectItem>
                          <SelectItem value="fruits">Fruits</SelectItem>
                          <SelectItem value="spices">Spices</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>GSD Location</Label>
                      <Select>
                        <SelectTrigger>
                          <SelectValue placeholder="All GSDs" />
                        </SelectTrigger>
                        <SelectContent className="max-h-60 overflow-y-auto">
                          <SelectItem value="all">All GSDs</SelectItem>
                          {Array.from({ length: 131 }, (_, i) => i + 1).map((gsd) => (
                            <SelectItem key={gsd} value={`gsd-${gsd}`}>
                              GSD {gsd}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Price Range</Label>
                      <Select>
                        <SelectTrigger>
                          <SelectValue placeholder="Any Price" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0-100">Under Rs. 100</SelectItem>
                          <SelectItem value="100-200">Rs. 100 - 200</SelectItem>
                          <SelectItem value="200-500">Rs. 200 - 500</SelectItem>
                          <SelectItem value="500+">Over Rs. 500</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Sort By</Label>
                      <Select>
                        <SelectTrigger>
                          <SelectValue placeholder="Newest First" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="newest">Newest First</SelectItem>
                          <SelectItem value="price-low">Price: Low to High</SelectItem>
                          <SelectItem value="price-high">Price: High to Low</SelectItem>
                          <SelectItem value="rating">Highest Rated</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Products Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {isLoading ? (
                  // Loading state
                  Array.from({ length: 8 }).map((_, i) => (
                    <Card key={i} className="animate-pulse">
                      <div className="aspect-square bg-gray-200"></div>
                      <CardContent className="p-4">
                        <div className="h-4 bg-gray-200 rounded mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded mb-2 w-2/3"></div>
                        <div className="h-6 bg-gray-200 rounded"></div>
                      </CardContent>
                    </Card>
                  ))
                ) : harvestProducts.length > 0 ? (
                  harvestProducts.map((product) => (
                    <Card key={product.id} className="hover:shadow-lg transition-shadow">
                      <div className="aspect-square bg-gray-200 flex items-center justify-center relative">
                        <span className="text-4xl">🌾</span>
                        {product.organicCertified && (
                          <span className="absolute top-2 right-2 px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded">
                            Organic
                          </span>
                        )}
                        {product.featured && (
                          <span className="absolute top-2 left-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded">
                            Featured
                          </span>
                        )}
                        {!product.inStock && (
                          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                            <span className="px-2 py-1 bg-red-500 text-white text-sm rounded">Out of Stock</span>
                          </div>
                        )}
                      </div>
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-semibold text-sm">{product.productName}</h4>
                          <span className="text-xs px-2 py-1 bg-yellow-100 text-yellow-800 rounded">
                            Grade {product.qualityGrade}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1 mb-2">
                          <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                          <span className="text-sm">
                            {product.farmerRating} ({product.farmerReviews})
                          </span>
                        </div>
                        <div className="flex items-center text-sm text-gray-600 mb-2">
                          <MapPin className="h-4 w-4 mr-1" />
                          {product.gsdLocation}
                        </div>
                        <p className="text-sm text-gray-600 mb-3">by {product.farmerName}</p>
                        <div className="flex justify-between items-center">
                          <div>
                            <span className="text-lg font-bold text-green-600">Rs. {product.unitPrice}</span>
                            <span className="text-sm text-gray-500">/{product.unit}</span>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => addToCart(product)}
                            disabled={!product.inStock}
                          >
                            {product.inStock ? "Add to Cart" : "Out of Stock"}
                          </Button>
                        </div>
                        <div className="text-xs text-gray-500 mt-2">
                          Available: {product.quantity} {product.unit}
                        </div>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="col-span-full text-center py-12">
                    <ShoppingCart className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No products found</h3>
                    <p className="text-gray-600 mb-4">Try adjusting your filters or check back later.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Orders Section */}
          {activeSection === "orders" && (
            <div>
              <h2 className="text-2xl font-bold mb-6">My Orders</h2>
              
              {customerOrders.length === 0 ? (
                <Card>
                  <CardContent className="py-16">
                    <div className="text-center">
                      <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">No orders yet</h3>
                      <p className="text-gray-600 mb-4">
                        Your confirmed orders will appear here after you complete a purchase.
                      </p>
                      <Button onClick={() => setActiveSection("marketplace")}>
                        Browse Products
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">
                  {customerOrders.map((order) => (
                    <Card key={order.orderNumber}>
                      <CardHeader>
                        <div className="flex justify-between items-center">
                          <CardTitle className="text-lg">
                            Order #{order.orderNumber}
                          </CardTitle>
                          <div className="flex items-center gap-4">
                            <Badge className={order.orderStatus === 'confirmed' ? 'bg-green-600' : 'bg-blue-600'}>
                              {order.orderStatus}
                            </Badge>
                            <span className="text-sm text-gray-500 flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              {new Date(order.transactionDate).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          {order.items.map((item: any, index: number) => (
                            <div key={index} className="flex justify-between items-center border-b pb-2">
                              <div>
                                <p className="font-medium">{item.productName}</p>
                                <p className="text-sm text-gray-500">by {item.farmerName}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-medium">
                                  {item.quantity} × Rs. {item.unitPrice} = Rs. {item.totalPrice.toLocaleString()}
                                </p>
                              </div>
                            </div>
                          ))}
                          <div className="flex justify-between items-center pt-2">
                            <span className="text-lg font-semibold">Total Amount</span>
                            <span className="text-xl font-bold text-green-600">
                              Rs. {order.totalAmount.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Cart & Analytics Section */}
          {activeSection === "cart" && (
            <div>
              <h2 className="text-2xl font-bold mb-6">Cart & Analytics</h2>

              {/* Current Cart Items */}
              <Card className="mb-8">
                <CardHeader>
                  <CardTitle>Current Cart ({cart.length} items)</CardTitle>
                </CardHeader>
                <CardContent>
                  {cart.length === 0 ? (
                    <div className="text-center py-8">
                      <ShoppingCart className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">Your cart is empty</h3>
                      <p className="text-gray-500 mb-4">Add some products to get started!</p>
                      <Button onClick={() => setActiveSection("marketplace")}>
                        Browse Products
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {cart.map((item) => (
                        <div key={item.id} className="flex items-center space-x-4 p-4 border rounded-lg">
                          <div className="flex-1">
                            <h4 className="font-medium">{item.productName}</h4>
                            <p className="text-sm text-gray-500">by {item.farmerName}</p>
                            <p className="text-sm text-gray-500">Rs. {item.price}/{item.unit} • Grade {item.qualityGrade}</p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateCartQuantity(item.productName, item.quantity - 1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-8 text-center">{item.quantity}</span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => updateCartQuantity(item.productName, item.quantity + 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">Rs. {(item.price * item.quantity).toLocaleString()}</p>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeFromCart(item.productName)}
                              className="text-red-600 hover:text-red-800 p-1"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                      <div className="flex justify-between items-center pt-4 border-t">
                        <span className="text-lg font-semibold">Total: Rs. {getCartTotal().toLocaleString()}</span>
                        <div className="space-x-2">
                          <Button variant="outline" onClick={clearCart}>
                            Clear Cart
                          </Button>
                          <Button onClick={proceedToCheckout}>
                            Proceed to Checkout
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Purchase Analytics */}
              <Card className="mb-8">
                <CardHeader>
                  <CardTitle>Purchase Analytics</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Spending Overview</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div className="flex justify-between items-center p-3 bg-green-50 rounded">
                            <span className="font-medium">Total Spent (This Year)</span>
                            <span className="text-green-600 font-bold">Rs. 0</span>
                          </div>
                          <div className="flex justify-between items-center p-3 bg-blue-50 rounded">
                            <span className="font-medium">Average Order Value</span>
                            <span className="text-blue-600 font-bold">Rs. 0</span>
                          </div>
                          <div className="flex justify-between items-center p-3 bg-yellow-50 rounded">
                            <span className="font-medium">Monthly Average</span>
                            <span className="text-yellow-600 font-bold">Rs. 0</span>
                          </div>
                          <div className="flex justify-between items-center p-3 bg-purple-50 rounded">
                            <span className="font-medium">Favorite Category</span>
                            <span className="text-purple-600 font-bold">None</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>Purchase Patterns</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <span>Total Orders</span>
                            <div className="flex items-center space-x-2">
                              <div className="w-32 bg-gray-200 rounded-full h-2">
                                <div className="bg-blue-600 h-2 rounded-full" style={{ width: '0%' }}></div>
                              </div>
                              <span className="text-sm font-semibold">0</span>
                            </div>
                          </div>
                          <div className="flex justify-between items-center">
                            <span>GSDs Purchased From</span>
                            <div className="flex items-center space-x-2">
                              <div className="w-32 bg-gray-200 rounded-full h-2">
                                <div className="bg-green-600 h-2 rounded-full" style={{ width: '0%' }}></div>
                              </div>
                              <span className="text-sm font-semibold">0</span>
                            </div>
                          </div>
                          <div className="flex justify-between items-center">
                            <span>Favorite Products</span>
                            <div className="flex items-center space-x-2">
                              <div className="w-32 bg-gray-200 rounded-full h-2">
                                <div className="bg-purple-600 h-2 rounded-full" style={{ width: '0%' }}></div>
                              </div>
                              <span className="text-sm font-semibold">0</span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="mt-6">
                    <CardHeader>
                      <CardTitle>Category-wise Spending</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="text-center p-4 bg-green-50 rounded-lg">
                          <h4 className="text-2xl font-bold text-green-600">Rs. 0</h4>
                          <p className="text-sm text-gray-600">Rice & Grains</p>
                        </div>
                        <div className="text-center p-4 bg-blue-50 rounded-lg">
                          <h4 className="text-2xl font-bold text-blue-600">Rs. 0</h4>
                          <p className="text-sm text-gray-600">Vegetables</p>
                        </div>
                        <div className="text-center p-4 bg-yellow-50 rounded-lg">
                          <h4 className="text-2xl font-bold text-yellow-600">Rs. 0</h4>
                          <p className="text-sm text-gray-600">Fruits</p>
                        </div>
                        <div className="text-center p-4 bg-purple-50 rounded-lg">
                          <h4 className="text-2xl font-bold text-purple-600">Rs. 0</h4>
                          <p className="text-sm text-gray-600">Spices</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
