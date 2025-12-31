"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Search, ShoppingCart, Leaf, Filter, User, Star, Phone, MapPin, Package, CheckCircle, Clock, FileText } from "lucide-react"
import { toast } from "sonner"
import PaymentGateway from "@/components/marketplace/PaymentGateway"

interface Product {
  id: string
  farmerId: string
  farmerName: string
  farmerPhone: string
  farmerLocation: string
  productName: string
  productCategory: string
  variety?: string
  quantity: number
  unit: string
  unitPrice: number
  qualityGrade: 'A' | 'B' | 'C' | 'Organic'
  harvestDate: string
  description?: string
  organicCertified: boolean
  inStock: boolean
  featured: boolean
  gsdLocation: string
  farmerRating: number
  farmerReviews: number
}

interface CartItem {
  product: Product
  quantity: number
}

interface Order {
  id: string
  orderNumber: string
  transactionDate: string
  items: Array<{
    productName: string
    farmerName: string
    quantity: number
    unitPrice: number
    totalPrice: number
  }>
  totalAmount: number
  orderStatus: string
  paymentStatus: string
}

export default function MarketplacePage() {
  const router = useRouter()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [cart, setCart] = useState<CartItem[]>([])
  const [showCart, setShowCart] = useState(false)
  const [showCheckout, setShowCheckout] = useState(false)
  const [showOrderConfirmed, setShowOrderConfirmed] = useState(false)
  const [confirmedOrder, setConfirmedOrder] = useState<any>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [purchaseQuantity, setPurchaseQuantity] = useState(1)
  const [activeTab, setActiveTab] = useState("marketplace")
  const [customerOrders, setCustomerOrders] = useState<Order[]>([])
  
  // Filters
  const [searchQuery, setSearchQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [gsdFilter, setGsdFilter] = useState("all")
  const [organicOnly, setOrganicOnly] = useState(false)
  const [sortBy, setSortBy] = useState("featured")
  const [statusFilter, setStatusFilter] = useState("all")

  // Checkout form
  const [checkoutForm, setCheckoutForm] = useState({
    customerName: "",
    customerPhone: "",
    deliveryAddress: "",
    paymentMethod: "cash",
    specialInstructions: ""
  })

  useEffect(() => {
    checkAuth()
    loadProducts()
    loadCustomerOrders()
  }, [])

  useEffect(() => {
    applyFilters()
  }, [products, searchQuery, categoryFilter, gsdFilter, organicOnly, sortBy, statusFilter])

  const checkAuth = () => {
    const user = JSON.parse(localStorage.getItem("hams_user") || "{}")
    if (!user.fullName || !user.phone) {
      // Allow browsing but require login for purchase
      console.log('User not logged in - browsing mode')
    }
    setCurrentUser(user)
  }

  const loadProducts = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams()
      if (categoryFilter !== "all") params.append("category", categoryFilter)
      if (gsdFilter !== "all") params.append("gsd", gsdFilter)
      if (organicOnly) params.append("organic", "true")
      if (statusFilter !== "all") params.append("status", statusFilter)

      const response = await fetch(`/api/marketplace/products?${params.toString()}`)
      const data = await response.json()
      
      console.log('Marketplace products API response:', data)

      if (data.success) {
        setProducts(data.data || [])
      } else {
        const errorMsg = data.error || 'Failed to load products'
        console.error('Error loading marketplace products:', errorMsg)
        toast.error("Error fetching marketplace products: " + errorMsg)
      }
    } catch (error: any) {
      console.error("Error loading products:", error)
      toast.error("Error loading marketplace products: " + (error?.message || 'Network error'))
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
        })
        setCustomerOrders(Array.from(ordersMap.values()))
      }
    } catch (error) {
      console.error("Error loading orders:", error)
    }
  }

  const applyFilters = () => {
    let filtered = [...products]

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(p => 
        p.productName.toLowerCase().includes(query) ||
        p.farmerName.toLowerCase().includes(query) ||
        p.productCategory.toLowerCase().includes(query) ||
        (p.variety && p.variety.toLowerCase().includes(query))
      )
    }

    // Category filter
    if (categoryFilter !== "all") {
      filtered = filtered.filter(p => 
        p.productCategory.toLowerCase() === categoryFilter.toLowerCase()
      )
    }

    // GSD filter
    if (gsdFilter !== "all") {
      if (gsdFilter.startsWith("gsd-")) {
        const gsdNumber = gsdFilter.replace("gsd-", "")
        filtered = filtered.filter(p => p.gsdLocation.includes(gsdNumber))
      }
    }

    // Organic filter
    if (organicOnly) {
      filtered = filtered.filter(p => p.organicCertified)
    }

    // Status filter (in_stock, limited_stock, out_of_stock)
    if (statusFilter !== "all") {
      filtered = filtered.filter(p => p.inStock)
    }

    // Sort
    switch (sortBy) {
      case "price_low":
        filtered.sort((a, b) => a.unitPrice - b.unitPrice)
        break
      case "price_high":
        filtered.sort((a, b) => b.unitPrice - a.unitPrice)
        break
      case "quantity":
        filtered.sort((a, b) => b.quantity - a.quantity)
        break
      case "featured":
      default:
        filtered.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))
        break
    }

    setFilteredProducts(filtered)
  }

  const addToCart = (product: Product, quantity: number) => {
    // Check if quantity exceeds available stock
    if (quantity > product.quantity) {
      toast.error(`Only ${product.quantity} ${product.unit} available in stock`)
      return
    }
    
    const existingItem = cart.find(item => item.product.id === product.id)
    
    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity
      if (newQuantity > product.quantity) {
        toast.error(`Cannot add more. Only ${product.quantity} ${product.unit} available`)
        return
      }
      setCart(cart.map(item => 
        item.product.id === product.id 
          ? { ...item, quantity: newQuantity }
          : item
      ))
    } else {
      setCart([...cart, { product, quantity }])
    }
    
    toast.success(`Added ${quantity}${product.unit} of ${product.productName} to cart`)
  }

  const removeFromCart = (productId: string) => {
    setCart(cart.filter(item => item.product.id !== productId))
  }

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId)
      return
    }
    
    setCart(cart.map(item => 
      item.product.id === productId ? { ...item, quantity } : item
    ))
  }

  const getCartTotal = () => {
    return cart.reduce((sum, item) => sum + (item.product.unitPrice * item.quantity), 0)
  }

  const handleCheckout = async () => {
    if (!currentUser?.fullName) {
      toast.error("Please log in to complete your purchase")
      router.push("/")
      return
    }

    if (cart.length === 0) {
      toast.error("Your cart is empty")
      return
    }

    try {
      const purchaseData = {
        customer: {
          id: currentUser.id || `guest_${Date.now()}`,
          name: checkoutForm.customerName || currentUser.fullName,
          phone: checkoutForm.customerPhone || currentUser.phone,
          email: currentUser.email || null
        },
        items: cart.map(item => ({
          productId: item.product.id,
          productName: item.product.productName,
          farmerId: item.product.farmerId,
          farmerName: item.product.farmerName,
          quantity: item.quantity,
          unitPrice: item.product.unitPrice,
          totalPrice: item.product.unitPrice * item.quantity
        })),
        totalAmount: getCartTotal(),
        paymentMethod: checkoutForm.paymentMethod,
        deliveryAddress: checkoutForm.deliveryAddress,
        specialInstructions: checkoutForm.specialInstructions
      }

      const response = await fetch("/api/marketplace/purchase", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(purchaseData)
      })

      const result = await response.json()

      if (result.success) {
        // Show order confirmation
        setConfirmedOrder({
          orderId: result.purchaseId,
          totalAmount: getCartTotal(),
          itemCount: cart.length,
          items: cart.map(item => ({
            productName: item.product.productName,
            quantity: item.quantity,
            totalPrice: item.product.unitPrice * item.quantity
          }))
        })
        setShowOrderConfirmed(true)
        setCart([])
        setShowCart(false)
        setShowCheckout(false)
        setCheckoutForm({
          customerName: "",
          customerPhone: "",
          deliveryAddress: "",
          paymentMethod: "cash",
          specialInstructions: ""
        })
        
        // Refresh products to show updated stock
        loadProducts()
        // Refresh customer orders
        loadCustomerOrders()
        // Switch to orders tab
        setActiveTab("orders")
      } else {
        toast.error(result.error || "Failed to complete purchase")
      }
    } catch (error) {
      console.error("Checkout error:", error)
      toast.error("Error completing purchase")
    }
  }

  const getQualityBadge = (quality: string) => {
    switch (quality) {
      case 'A':
      case 'Organic':
        return <Badge className="bg-green-600">Premium</Badge>
      case 'B':
        return <Badge className="bg-blue-600">Standard</Badge>
      case 'C':
        return <Badge className="bg-yellow-600">Economy</Badge>
      default:
        return <Badge>Standard</Badge>
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => router.push("/")}
                className="text-green-600 hover:text-green-700"
              >
                ← Back
              </Button>
              <div className="flex items-center">
                <Leaf className="h-8 w-8 text-green-600 mr-2" />
                <h1 className="text-2xl font-bold text-gray-900">HAMS Marketplace</h1>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="relative">
                <Button 
                  variant="outline" 
                  onClick={() => setShowCart(true)}
                  className="relative"
                >
                  <ShoppingCart className="h-5 w-5 mr-2" />
                  Cart
                  {cart.length > 0 && (
                    <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {cart.length}
                    </span>
                  )}
                </Button>
              </div>
              
              {currentUser?.fullName ? (
                <div className="flex items-center space-x-2">
                  <User className="h-5 w-5 text-gray-500" />
                  <span className="text-sm font-medium">{currentUser.fullName}</span>
                </div>
              ) : (
                <Button variant="outline" onClick={() => router.push("/")}>
                  Login
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="marketplace" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Marketplace
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              My Orders
              {customerOrders.length > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {customerOrders.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="marketplace">
            {/* Search and Filters */}
            <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
                <div className="lg:col-span-2">
                  <Label htmlFor="search">Search Products</Label>
                  <div className="relative mt-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="search"
                      placeholder="Search products or farmers..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="vegetables">Vegetables</SelectItem>
                      <SelectItem value="fruits">Fruits</SelectItem>
                      <SelectItem value="rice">Rice</SelectItem>
                      <SelectItem value="spices">Spices</SelectItem>
                      <SelectItem value="dairy">Dairy</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="gsd">Location (GSD)</Label>
                  <Select value={gsdFilter} onValueChange={setGsdFilter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="All Locations" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Locations</SelectItem>
                      {Array.from({ length: 131 }, (_, i) => i + 1).map(gsd => (
                        <SelectItem key={gsd} value={`gsd-${gsd}`}>GSD {gsd}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="status">Stock Status</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="All Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Products</SelectItem>
                      <SelectItem value="in_stock">In Stock</SelectItem>
                      <SelectItem value="limited_stock">Limited Stock</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="sort">Sort By</Label>
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="featured">Featured</SelectItem>
                      <SelectItem value="price_low">Price: Low to High</SelectItem>
                      <SelectItem value="price_high">Price: High to Low</SelectItem>
                      <SelectItem value="quantity">Quantity Available</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center mt-4 space-x-4">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={organicOnly}
                    onChange={(e) => setOrganicOnly(e.target.checked)}
                    className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                  />
                  <span className="text-sm">Organic Only</span>
                </label>
              </div>
            </div>

            {/* Products Grid */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-lg shadow-sm p-6 animate-pulse">
                    <div className="h-48 bg-gray-200 rounded mb-4"></div>
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-16">
                <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No products found</h3>
                <p className="text-gray-600 mb-4">
                  {products.length === 0 
                    ? "No products available in the marketplace yet."
                    : "Try adjusting your filters to find more products."}
                </p>
                {products.length === 0 && (
                  <p className="text-sm text-gray-500">
                    Farmers haven't added their harvest to the marketplace yet.
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredProducts.map((product) => (
                  <Card key={product.id} className="hover:shadow-lg transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          {product.featured && (
                            <Badge className="bg-yellow-500 mb-2">Featured</Badge>
                          )}
                          <h3 className="text-lg font-semibold">{product.productName}</h3>
                          <p className="text-sm text-gray-600">{product.productCategory}</p>
                        </div>
                        {getQualityBadge(product.qualityGrade)}
                      </div>

                      {product.variety && (
                        <p className="text-sm text-gray-500 mb-2">Variety: {product.variety}</p>
                      )}

                      <div className="space-y-2 mb-4">
                        <div className="flex items-center text-sm text-gray-600">
                          <User className="h-4 w-4 mr-2" />
                          {product.farmerName}
                        </div>
                        <div className="flex items-center text-sm text-gray-600">
                          <MapPin className="h-4 w-4 mr-2" />
                          {product.gsdLocation}
                        </div>
                        <div className="flex items-center text-sm text-gray-600">
                          <Star className="h-4 w-4 mr-2 text-yellow-500" />
                          {product.farmerRating.toFixed(1)} ({product.farmerReviews} reviews)
                        </div>
                        {product.organicCertified && (
                          <div className="flex items-center text-sm text-green-600">
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Organic Certified
                          </div>
                        )}
                      </div>

                      <div className="flex justify-between items-center mb-4">
                        <div>
                          <p className="text-2xl font-bold text-green-600">
                            Rs. {product.unitPrice}/{product.unit}
                          </p>
                          <p className={`text-sm ${product.inStock ? 'text-green-600' : 'text-red-600'}`}>
                            {product.quantity > 0 
                              ? `${product.quantity.toLocaleString()} ${product.unit} available`
                              : 'Out of stock'}
                          </p>
                        </div>
                      </div>

                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            setSelectedProduct(product)
                            setPurchaseQuantity(1)
                          }}
                        >
                          View Details
                        </Button>
                        <Button
                          className="flex-1 bg-green-600 hover:bg-green-700"
                          disabled={!product.inStock || product.quantity <= 0}
                          onClick={() => addToCart(product, 1)}
                        >
                          <ShoppingCart className="h-4 w-4 mr-1" />
                          Add
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="orders">
            {/* Orders Section */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-2xl font-bold mb-6">My Orders</h2>
              
              {customerOrders.length === 0 ? (
                <div className="text-center py-16">
                  <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No orders yet</h3>
                  <p className="text-gray-600 mb-4">
                    Your confirmed orders will appear here after you complete a purchase.
                  </p>
                  <Button onClick={() => setActiveTab("marketplace")}>
                    Browse Products
                  </Button>
                </div>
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
                            <span className="text-sm text-gray-500">
                              {new Date(order.transactionDate).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          {order.items.map((item, index) => (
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
          </TabsContent>
        </Tabs>
      </div>

      {/* Product Details Dialog */}
      <Dialog open={!!selectedProduct} onOpenChange={() => setSelectedProduct(null)}>
        {selectedProduct && (
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{selectedProduct.productName}</DialogTitle>
              <DialogDescription>
                {selectedProduct.productCategory} • {selectedProduct.variety || 'Standard variety'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                {getQualityBadge(selectedProduct.qualityGrade)}
                {selectedProduct.organicCertified && (
                  <Badge variant="outline" className="text-green-600 border-green-600">
                    Organic Certified
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Farmer:</span>
                  <p className="font-medium">{selectedProduct.farmerName}</p>
                </div>
                <div>
                  <span className="text-gray-500">Location:</span>
                  <p className="font-medium">{selectedProduct.gsdLocation}</p>
                </div>
                <div>
                  <span className="text-gray-500">Harvest Date:</span>
                  <p className="font-medium">{selectedProduct.harvestDate}</p>
                </div>
                <div>
                  <span className="text-gray-500">Available:</span>
                  <p className="font-medium">{selectedProduct.quantity} {selectedProduct.unit}</p>
                </div>
              </div>

              <div>
                <span className="text-gray-500 text-sm">Description:</span>
                <p className="text-sm">{selectedProduct.description || 'No description available'}</p>
              </div>

              <div className="border-t pt-4">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-lg font-semibold">Price:</span>
                  <span className="text-2xl font-bold text-green-600">
                    Rs. {selectedProduct.unitPrice}/{selectedProduct.unit}
                  </span>
                </div>

                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPurchaseQuantity(Math.max(1, purchaseQuantity - 1))}
                    >
                      -
                    </Button>
                    <Input
                      type="number"
                      value={purchaseQuantity}
                      onChange={(e) => setPurchaseQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-20 text-center"
                      min={1}
                      max={selectedProduct.quantity}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPurchaseQuantity(Math.min(selectedProduct.quantity, purchaseQuantity + 1))}
                    >
                      +
                    </Button>
                  </div>
                  <div className="flex-1 text-right">
                    <span className="text-lg font-semibold">
                      Total: Rs. {(selectedProduct.unitPrice * purchaseQuantity).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex space-x-2">
                <Button variant="outline" className="flex-1" onClick={() => setSelectedProduct(null)}>
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  disabled={!selectedProduct.inStock || purchaseQuantity > selectedProduct.quantity}
                  onClick={() => {
                    addToCart(selectedProduct, purchaseQuantity)
                    setSelectedProduct(null)
                  }}
                >
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  Add to Cart
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Shopping Cart Dialog */}
      <Dialog open={showCart} onOpenChange={setShowCart}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Shopping Cart</DialogTitle>
            <DialogDescription>
              {cart.length} {cart.length === 1 ? 'item' : 'items'} in your cart
            </DialogDescription>
          </DialogHeader>

          {cart.length === 0 ? (
            <div className="text-center py-8">
              <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">Your cart is empty</p>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map((item) => (
                <div key={item.product.id} className="flex items-center justify-between border-b pb-4">
                  <div className="flex-1">
                    <h4 className="font-medium">{item.product.productName}</h4>
                    <p className="text-sm text-gray-500">
                      Rs. {item.product.unitPrice}/{item.product.unit} × {item.quantity}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                    >
                      -
                    </Button>
                    <span className="w-8 text-center">{item.quantity}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                      disabled={item.quantity >= item.product.quantity}
                    >
                      +
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600"
                      onClick={() => removeFromCart(item.product.id)}
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="text-right ml-4">
                    <p className="font-semibold">
                      Rs. {(item.product.unitPrice * item.quantity).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}

              <div className="border-t pt-4">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-semibold">Total:</span>
                  <span className="text-2xl font-bold text-green-600">
                    Rs. {getCartTotal().toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex space-x-2">
                <Button variant="outline" className="flex-1" onClick={() => setShowCart(false)}>
                  Continue Shopping
                </Button>
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  onClick={() => {
                    setShowCart(false)
                    setShowCheckout(true)
                  }}
                >
                  Proceed to Checkout
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Order Confirmed Dialog */}
      <Dialog open={showOrderConfirmed} onOpenChange={setShowOrderConfirmed}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="h-20 w-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-12 w-12 text-green-600" />
              </div>
            </div>
            <DialogTitle className="text-2xl text-green-600">Order Confirmed!</DialogTitle>
            <DialogDescription className="text-lg">
              Your order has been successfully placed.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-600">Order ID:</span>
                <span className="font-medium">{confirmedOrder?.orderId}</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-600">Items:</span>
                <span className="font-medium">{confirmedOrder?.itemCount}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Total:</span>
                <span className="text-xl font-bold text-green-600">
                  Rs. {confirmedOrder?.totalAmount?.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="border-t pt-4">
              <h4 className="font-medium mb-2">Order Items:</h4>
              {confirmedOrder?.items?.map((item: any, index: number) => (
                <div key={index} className="flex justify-between text-sm py-1">
                  <span>{item.productName} × {item.quantity}</span>
                  <span className="font-medium">Rs. {item.totalPrice.toLocaleString()}</span>
                </div>
              ))}
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <Clock className="h-5 w-5 text-blue-600 mt-0.5" />
                <p className="text-sm text-blue-700">
                  You will receive a notification when your order is ready for pickup. 
                  The farmer has been notified of your order.
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-2 mt-6">
            <Button 
              variant="outline" 
              className="flex-1" 
              onClick={() => setShowOrderConfirmed(false)}
            >
              Close
            </Button>
            <Button 
              className="flex-1 bg-green-600 hover:bg-green-700"
              onClick={() => {
                setShowOrderConfirmed(false)
                setActiveTab("orders")
              }}
            >
              View My Orders
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment Gateway Dialog */}
      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Payment Gateway</DialogTitle>
            <DialogDescription>Complete your purchase securely</DialogDescription>
          </DialogHeader>

          <PaymentGateway
            customerId={currentUser?.id || `guest_${Date.now()}`}
            customerName={currentUser?.fullName || checkoutForm.customerName}
            customerEmail={currentUser?.email || ''}
            customerPhone={currentUser?.phone || checkoutForm.customerPhone}
            cartItems={cart.map((item, index) => ({
              id: `cart_${item.product.id}_${index}`,
              productId: item.product.id,
              productName: item.product.productName,
              farmerName: item.product.farmerName,
              quantity: item.quantity,
              unitPrice: item.product.unitPrice,
              totalPrice: item.product.unitPrice * item.quantity,
              imageUrl: undefined
            }))}
            onPaymentSuccess={(result) => {
              toast.success("Payment completed successfully!")
              setCart([])
              setShowCart(false)
              setShowCheckout(false)
              loadProducts()
            }}
            onPaymentError={(error) => {
              toast.error(error || "Payment failed")
            }}
            onCancel={() => setShowCheckout(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
