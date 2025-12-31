"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import {
  Leaf,
  LayoutDashboard,
  MapPin,
  ShoppingCart,
  Settings,
  FileText,
  Plus,
  Menu,
  User,
  CheckCircle,
  Edit,
  Droplets,
  Sun,
  DollarSign,
  Package,
  TrendingUp,
  HelpCircle,
  RefreshCw,
  Trash2,
  ExternalLink,
  Image as ImageIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

// Import advanced components
import { SalesChart } from "@/components/charts/SalesChart"
import { HelpCenter } from "@/components/help/HelpCenter"
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown"
import { AnalyticsSection } from "@/components/analytics/AnalyticsSection"
import { ActivityFeed } from "@/components/activity/ActivityFeed"
import { Toaster } from "@/components/ui/sonner"
import { ErrorBoundary } from "@/components/error-boundary"

interface Land {
  id: number
  name: string
  size: number
  type: string
  location: string
  soil_type?: string
  description?: string
  gramaSewaDivision?: string
  status: string
  cultivated_area?: number
  available_area?: number
}

interface Crop {
  id: number
  name: string
  variety?: string
  land_name?: string
  land_id?: string
  area?: number
  planted_date?: string
  expected_harvest_date?: string
  health: string
  estimated_yield?: number
  status: string
  stage?: string
}

interface Harvest {
  id: number
  crop_id?: string
  crop_name: string
  crop_variety?: string
  land_name: string
  land_id?: string
  harvest_date: string
  quantity: number
  unit: string
  quality_grade: string
  notes?: string
  status: string
}

export default function FarmerDashboard() {
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [activeSection, setActiveSection] = useState("dashboard")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")

  // Modal states
  const [showAddLand, setShowAddLand] = useState(false)
  const [showAddCrop, setShowAddCrop] = useState(false)
  const [showAddSale, setShowAddSale] = useState(false)
  const [showAddEquipment, setShowAddEquipment] = useState(false)
  const [showAddProduct, setShowAddProduct] = useState(false)
  const [showCharts, setShowCharts] = useState(false)

  // Data states
  const [lands, setLands] = useState<Land[]>([])
  const [crops, setCrops] = useState<Crop[]>([])
  const [stats, setStats] = useState({
    totalLands: 0,
    activeCrops: 0,
    monthlySales: 0,
    equipmentCount: 0,
  })

  // Form states
  const [landForm, setLandForm] = useState({
    name: "",
    size: "",
    type: "",
    location: "",
    soil_type: "",
    description: "",
    gramaSewaDivision: "",
  })

  const [cropForm, setCropForm] = useState({
    name: "",
    variety: "",
    land_id: "",
    area: "",
    planted_date: "",
    expected_harvest_date: "",
    health: "good",
    estimated_yield: "",
    notes: "",
  })

  const [saleForm, setSaleForm] = useState({
    product: "",
    quantity: "",
    unit_price: "",
    customer: "",
    payment_method: "",
  })

  const [equipmentForm, setEquipmentForm] = useState({
    name: "",
    type: "",
    model: "",
    location: "",
    purchase_date: "",
    purchase_value: "",
    notes: "",
  })

  // Add after existing form states
  const [showAddHarvest, setShowAddHarvest] = useState(false)
  const [harvests, setHarvests] = useState<Array<{
    id: number
    crop_id?: string
    crop_name: string
    crop_variety?: string
    land_id?: string
    land_name: string
    harvest_date: string
    quantity: number
    unit: string
    quality_grade: string
    notes?: string
    status: string
  }>>([])
  const [salesRecords, setSalesRecords] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [isLoadingSales, setIsLoadingSales] = useState(false)
  const [isLoadingHarvests, setIsLoadingHarvests] = useState(false)
  // Equipment state
  const [equipment, setEquipment] = useState<any[]>([])
  
  // Products state
  const [products, setProducts] = useState<any[]>([])

  const [harvestForm, setHarvestForm] = useState({
    crop_id: "",
    harvest_date: "",
    quantity: "",
    unit: "kg",
    land_id: "",
    quality_grade: "A",
    notes: "",
  })

  const [productForm, setProductForm] = useState({
    name: "",
    harvest_id: "",
    quantity: "",
    unit: "kg",
    unit_price: "",
    quality_grade: "A",
    description: "",
    image_url: "",
    image_file: null as File | null,
  })
  
  const router = useRouter()

  useEffect(() => {
    checkAuth()
    // Load dashboard data after auth check completes
  }, [])

  // Separate useEffect to load data after auth
  useEffect(() => {
    if (currentUser?.id) {
      loadDashboardData()
      loadSalesRecords()
      loadNotifications()
      loadEquipment()
      loadProducts()
    }
  }, [currentUser?.id])

  const checkAuth = () => {
    const user = JSON.parse(localStorage.getItem("hams_user") || "{}")
    if (!user.fullName || !user.phone || user.role !== "farmer") {
      router.push("/")
      return
    }
    setCurrentUser(user)
  }

  const loadDashboardData = async () => {
    if (!currentUser?.id) {
      console.log('No current user, skipping dashboard data load')
      return
    }
    
    try {
      console.log('Loading dashboard data for farmer:', currentUser.id)
      
      // Use the user's UUID for database queries (this is the correct ID format)
      const userId = currentUser.id
      
      // Load all data in parallel
      const [landsResponse, cropsResponse, harvestsResponse] = await Promise.all([
        fetch(`/api/farmer/lands?farmerId=${userId}`),
        fetch(`/api/farmer/crops?farmerId=${userId}`),
        fetch(`/api/farmer/harvests?farmerId=${userId}`)
      ])
      
      let formattedLands: Land[] = []
      let formattedCrops: Crop[] = []
      let formattedHarvests: any[] = []
      
      // Process lands
      if (landsResponse.ok) {
        const landsData = await landsResponse.json()
        console.log('Lands data:', landsData)
        
        if (landsData.success && Array.isArray(landsData.data)) {
          formattedLands = landsData.data.map((land: any) => ({
            id: land.id,
            name: land.land_title || 'Unknown Land',
            size: parseFloat(land.total_area_hectares) || 0,
            type: land.land_type || 'Unknown',
            location: land.address || 'Location not specified',
            soil_type: land.soil_type,
            description: land.description,
            gramaSewaDivision: land.grama_sewa_division?.toString() || '',
            status: land.status || 'active',
            cultivated_area: parseFloat(land.cultivated_area_hectares) || 0,
            available_area: Math.max(0, (parseFloat(land.total_area_hectares) || 0) - (parseFloat(land.cultivated_area_hectares) || 0))
          }))
        }
      }
      
      // Process crops
      if (cropsResponse.ok) {
        const cropsData = await cropsResponse.json()
        console.log('Crops data:', cropsData)
        
        if (cropsData.success && Array.isArray(cropsData.data)) {
          formattedCrops = cropsData.data.map((crop: any) => ({
            id: crop.id,
            name: crop.crop_name || 'Unknown Crop',
            variety: crop.variety,
            land_name: crop.land_title || 'No land assigned',
            land_id: crop.land_id || null,
            area: parseFloat(crop.planted_area_hectares) || 0,
            planted_date: crop.planting_date,
            expected_harvest_date: crop.expected_harvest_date,
            health: crop.health_status || 'good',
            estimated_yield: parseFloat(crop.estimated_yield_kg) || 0,
            status: crop.status || 'active',
            stage: crop.current_stage || 'unknown'
          }))
        }
      }
      
      // Process harvests
      if (harvestsResponse.ok) {
        const harvestsData = await harvestsResponse.json()
        console.log('Harvests data:', harvestsData)
        
        if (harvestsData.success && Array.isArray(harvestsData.data)) {
          formattedHarvests = harvestsData.data.map((harvest: any) => ({
            id: harvest.id,
            crop_id: harvest.crop_id,
            crop_name: harvest.crop_name || 'Unknown Crop',
            crop_variety: harvest.variety,
            land_id: harvest.land_id,
            land_name: harvest.land_title || 'Unknown Land',
            harvest_date: harvest.harvest_date,
            quantity: parseFloat(harvest.total_yield_kg) || 0,
            unit: 'kg',
            quality_grade: harvest.quality || 'A',
            notes: harvest.notes,
            status: harvest.status || 'completed'
          }))
        }
      }
      
      // Update all states at once with the loaded data
      setLands(formattedLands)
      setCrops(formattedCrops)
      setHarvests(formattedHarvests)
      
      // Update stats with current counts after all data is loaded
      const currentStats = {
        totalLands: formattedLands.length,
        activeCrops: formattedCrops.length,
        monthlySales: 0,
        equipmentCount: equipment.length,
      }
      setStats(currentStats)
      console.log('Updated stats:', currentStats)
      
    } catch (error) {
      console.error('Error loading dashboard data:', error)
      // Don't show error toast for data loading issues to avoid spam
    }
  }

  const loadSalesRecords = async () => {
    setIsLoadingSales(true)
    try {
      // Use the user's UUID for marketplace queries
      const userId = currentUser?.id || 'unknown'
      const response = await fetch(`/api/marketplace/purchase?farmerId=${userId}`)
      const data = await response.json()
      
      if (data.success) {
        setSalesRecords(data.data)
      }
    } catch (error) {
      console.error('Error loading sales records:', error)
      showSuccess('Error loading sales data')
    } finally {
      setIsLoadingSales(false)
    }
  }

  const loadNotifications = async () => {
    try {
      // Use the user's UUID for notifications
      const userId = currentUser?.id || 'unknown'
      const response = await fetch(`/api/marketplace/notifications?farmerId=${userId}`)
      const data = await response.json()
      
      if (data.success) {
        setNotifications(data.data)
      }
    } catch (error) {
      console.error('Error loading notifications:', error)
    }
  }

  // Add after loadEquipment
  const loadProducts = async () => {
    try {
      const userId = currentUser?.id || 'unknown'
      const response = await fetch(`/api/farmer/products?farmerId=${userId}`)
      const data = await response.json()
      
      console.log('Products API response:', data)
      
      if (data.success) {
        setProducts(data.data || [])
      } else if (data.error) {
        console.error('Error loading products:', data.error)
        showSuccess("Error loading products: " + data.error, true)
      }
    } catch (error: any) {
      console.error('Error loading products:', error)
      showSuccess("Error loading products: " + (error?.message || 'Network error'), true)
    }
  }
  
  const loadEquipment = async () => {
    try {
      const userId = currentUser?.id || 'unknown'
      const response = await fetch(`/api/farmer/equipment?farmerId=${userId}`)
      const data = await response.json()
      
      if (data.success) {
        setEquipment(data.data || [])
        // Update stats with equipment count
        setStats(prev => ({ ...prev, equipmentCount: (data.data || []).length }))
      }
    } catch (error) {
      console.error('Error loading equipment:', error)
    }
  }

  const markNotificationAsRead = async (notificationId: string) => {
    try {
      const userId = currentUser?.id || 'unknown'
      const response = await fetch(`/api/marketplace/notifications?farmerId=${userId}¬ificationId=${notificationId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ read: true })
      })
      
      if (response.ok) {
        setNotifications(notifications.map(n => 
          n.id === notificationId ? { ...n, read: true } : n
        ))
      }
    } catch (error) {
      console.error('Error marking notification as read:', error)
    }
  }

  const showSuccess = (message: string, isError = false) => {
    if (isError) {
      toast.error(message)
    } else {
      toast.success(message)
    }
    setSuccessMessage(message)
    setTimeout(() => setSuccessMessage(""), 3000)
  }

  const handleAddLand = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!landForm.gramaSewaDivision) {
      showSuccess("Please select a Grama Sewa Division.")
      return
    }
    
    try {
      console.log('Adding land with data:', landForm)
      
      const landData = {
        farmer_id: currentUser.id,
        land_title: landForm.name,
        land_type: landForm.type,
        total_area_hectares: Number.parseFloat(landForm.size),
        soil_type: landForm.soil_type,
        ownership_type: 'owned',
        address: landForm.location,
        description: landForm.description
      }
      
      console.log('Land data to send:', landData)
      
      const response = await fetch('/api/farmer/lands', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(landData)
      })
      
      const result = await response.json()
      console.log('Land creation result:', result)
      
      if (result.success) {
        // Clear form and close modal
        setLandForm({
          name: "",
          size: "",
          type: "",
          location: "",
          soil_type: "",
          description: "",
          gramaSewaDivision: "",
        })
        setShowAddLand(false)
        
        // Reload dashboard data to reflect changes with a small delay to ensure database update
        setTimeout(async () => {
          await loadDashboardData()
        }, 500)
        
        showSuccess("Land registered successfully!")
      } else {
        showSuccess("Error registering land: " + result.error)
      }
    } catch (error) {
      console.error('Error adding land:', error)
      showSuccess("Error registering land")
    }
  }

  const handleAddCrop = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      console.log('Adding crop with data:', cropForm)
      
      // Validate required fields
      if (!cropForm.name) {
        showSuccess("Please fill in crop name")
        return
      }
      
      if (!cropForm.planted_date) {
        showSuccess("Please select planting date")
        return
      }
      
      // Convert area from acres to hectares (1 acre = 0.404686 hectares)
      const areaInHectares = cropForm.area ? (Number.parseFloat(cropForm.area) * 0.404686) : 0
      
      // Convert estimated yield from KG to the format expected by the database
      const estimatedYield = cropForm.estimated_yield ? Number.parseFloat(cropForm.estimated_yield) : 0
      
      const cropData = {
        farmer_id: currentUser.id,
        land_id: cropForm.land_id && cropForm.land_id.trim() !== '' ? cropForm.land_id : null,
        crop_name: cropForm.name.trim(),
        variety: cropForm.variety?.trim() || null,
        planted_area_hectares: areaInHectares,
        planting_date: cropForm.planted_date,
        expected_harvest_date: cropForm.expected_harvest_date || null,
        current_stage: 'seed',
        health_status: cropForm.health || 'good',
        estimated_yield_kg: estimatedYield,
        notes: cropForm.notes?.trim() || null,
        category: 'Vegetables' // Default category
      }
      
      console.log('Crop data to send:', cropData)
      
      const response = await fetch('/api/farmer/crops', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(cropData)
      })
      
      const result = await response.json()
      console.log('Crop creation result:', result)
      
      if (result.success) {
        // Clear form and close modal
        setCropForm({
          name: "",
          variety: "",
          land_id: "",
          area: "",
          planted_date: "",
          expected_harvest_date: "",
          health: "good",
          estimated_yield: "",
          notes: "",
        })
        setShowAddCrop(false)
        
        // Reload dashboard data to reflect changes with a small delay
        setTimeout(async () => {
          await loadDashboardData()
        }, 500)
        
        showSuccess("Crop added successfully!")
      } else {
        showSuccess("Error adding crop: " + (result.error || 'Unknown error'))
      }
    } catch (error: any) {
      console.error('Error adding crop:', error)
      showSuccess("Error adding crop: " + (error?.message || 'Unknown error'))
    }
  }

  const handleAddSale = (e: React.FormEvent) => {
    e.preventDefault()
    const saleAmount = Number.parseFloat(saleForm.quantity) * Number.parseFloat(saleForm.unit_price)
    setStats({ ...stats, monthlySales: stats.monthlySales + saleAmount })
    setSaleForm({
      product: "",
      quantity: "",
      unit_price: "",
      customer: "",
      payment_method: "",
    })
    setShowAddSale(false)
    showSuccess("Sale recorded successfully!")
  }

  const handleAddEquipment = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const equipmentData = {
        farmer_id: currentUser.id,
        equipment_name: equipmentForm.name,
        equipment_type: equipmentForm.type,
        brand: equipmentForm.model ? equipmentForm.model.split(' ')[0] : null,
        model: equipmentForm.model,
        purchase_date: equipmentForm.purchase_date,
        purchase_value_lkr: Number.parseFloat(equipmentForm.purchase_value) || 0,
        location: equipmentForm.location,
        notes: equipmentForm.notes
      }
      
      const response = await fetch('/api/farmer/equipment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(equipmentData)
      })
      
      const result = await response.json()
      
      if (result.success) {
        // Reload dashboard data to reflect changes
        await loadDashboardData()
        await loadEquipment()
        setEquipmentForm({
          name: "",
          type: "",
          model: "",
          location: "",
          purchase_date: "",
          purchase_value: "",
          notes: "",
        })
        setShowAddEquipment(false)
        showSuccess("Equipment added successfully!")
      } else {
        showSuccess("Error adding equipment: " + result.error)
      }
    } catch (error) {
      console.error('Error adding equipment:', error)
      showSuccess("Error adding equipment")
    }
  }

  const handleAddHarvest = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      console.log('Adding harvest with data:', harvestForm)
      console.log('Available crops:', crops)
      console.log('Available lands:', lands)
      
      // Validate required fields
      if (!harvestForm.crop_id || !harvestForm.harvest_date || !harvestForm.quantity || !harvestForm.land_id) {
        showSuccess("Please fill in all required fields", true)
        return
      }
      
      // Check if crops and lands are available
      if (!crops || crops.length === 0) {
        showSuccess("No crops available. Please add crops first.", true)
        return
      }
      
      if (!lands || lands.length === 0) {
        showSuccess("No land parcels available. Please add land first.", true)
        return
      }
      
      // Find the selected crop to get its ID
      const selectedCrop = crops.find((c) => c && c.id && c.id.toString() === harvestForm.crop_id)
      
      if (!selectedCrop) {
        console.error('Selected crop ID not found:', harvestForm.crop_id, 'Available crops:', crops.map(c => ({ id: c.id, name: c.name })))
        showSuccess(`Selected crop not found. Please try selecting a different crop. (ID: ${harvestForm.crop_id})`, true)
        return
      }
      
      // Find the selected land to get its area
      const selectedLand = lands.find((l) => l && l.id && l.id.toString() === harvestForm.land_id)
      
      if (!selectedLand) {
        console.error('Selected land ID not found:', harvestForm.land_id, 'Available lands:', lands.map(l => ({ id: l.id, name: l.name })))
        showSuccess(`Selected land not found. Please try selecting a different land parcel. (ID: ${harvestForm.land_id})`, true)
        return
      }
      
      // Validate quantity input
      const quantity = Number.parseFloat(harvestForm.quantity)
      if (isNaN(quantity) || quantity <= 0) {
        showSuccess("Please enter a valid quantity greater than 0", true)
        return
      }
      
      // Use the crop's area if available, otherwise use land area
      const harvestArea = selectedCrop.area || (selectedLand.size ? parseFloat(selectedLand.size.toString()) : 1)
      
      // Convert quantity based on unit
      let totalYield = quantity
      if (harvestForm.unit === 'tons') {
        totalYield = totalYield * 1000 // Convert tons to kg
      } else if (harvestForm.unit === 'bags') {
        totalYield = totalYield * 25 // Assume 25kg per bag
      } else if (harvestForm.unit === 'pounds') {
        totalYield = totalYield * 0.453592 // Convert pounds to kg
      }
      
      const harvestData = {
        farmer_id: currentUser?.id,
        crop_id: selectedCrop.id,
        land_id: selectedLand.id,  // Now including land_id
        harvest_date: harvestForm.harvest_date,
        area_harvested_hectares: harvestArea,
        total_yield_kg: totalYield,
        quality: harvestForm.quality_grade,
        harvest_method: 'manual',
        notes: harvestForm.notes,
        // Add market price for marketplace
        market_price_lkr: 150, // Default price per kg
      }
      
      console.log('Harvest data to send:', harvestData)
      
      const response = await fetch('/api/farmer/harvests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(harvestData)
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`)
      }
      
      const result = await response.json()
      console.log('Harvest creation result:', result)
      
      if (result.success) {
        // Clear form and close modal
        setHarvestForm({
          crop_id: "",
          harvest_date: "",
          quantity: "",
          unit: "kg",
          land_id: "",
          quality_grade: "A",
          notes: "",
        })
        setShowAddHarvest(false)
        
        // Reload dashboard data to reflect changes with a small delay
        setTimeout(async () => {
          try {
            await loadDashboardData()
          } catch (reloadError) {
            console.error('Error reloading dashboard data:', reloadError)
          }
        }, 500)
        
        showSuccess(result.message || "Harvest recorded successfully and added to marketplace!")
      } else {
        showSuccess("Error recording harvest: " + (result.error || 'Unknown error'), true)
      }
    } catch (error: any) {
      console.error('Error adding harvest:', error)
      showSuccess("Error recording harvest: " + (error?.message || 'Unknown error'), true)
    }
  }

  const calculateSalesStats = () => {
    const totalSales = salesRecords.reduce((sum, sale) => sum + sale.totalPrice, 0)
    const totalTransactions = salesRecords.length
    const monthlySales = salesRecords
      .filter(sale => {
        const saleDate = new Date(sale.purchaseDate)
        const currentMonth = new Date().getMonth()
        const currentYear = new Date().getFullYear()
        return saleDate.getMonth() === currentMonth && saleDate.getFullYear() === currentYear
      })
      .reduce((sum, sale) => sum + sale.totalPrice, 0)
    
    return { totalSales, totalTransactions, monthlySales }
  }

  // Edit/Delete functions for lands
  const handleEditLand = (landId: number) => {
    const land = lands.find(l => l.id === landId)
    if (!land) return

    const newName = prompt(`Edit land name (current: ${land.name}):`, land.name)
    const newSize = prompt(`Edit land size in acres (current: ${land.size}):`, land.size.toString())
    const newType = prompt(`Edit land type (current: ${land.type}):`, land.type)
    const newLocation = prompt(`Edit location (current: ${land.location}):`, land.location)

    if (newName && newSize && newType && newLocation) {
      setLands(prev => prev.map(l => 
        l.id === landId 
          ? { 
              ...l, 
              name: newName, 
              size: parseFloat(newSize), 
              type: newType, 
              location: newLocation 
            } 
          : l
      ))
      showSuccess(`Land "${land.name}" updated successfully`)
    }
  }

  const handleDeleteLand = async (landId: number) => {
    const land = lands.find(l => l.id === landId)
    if (!land) return

    if (confirm(`Are you sure you want to delete land "${land.name}"? This will also affect any crops planted on this land.`)) {
      try {
        const userId = currentUser?.id
        const response = await fetch(`/api/farmer/lands?landId=${landId}&farmerId=${userId}`, {
          method: 'DELETE'
        })
        
        if (response.ok) {
          setLands(prev => prev.filter(l => l.id !== landId))
          setCrops(prev => prev.filter(c => {
            const selectedLand = lands.find(l => l.id === landId)
            return c.land_name !== selectedLand?.name
          }))
          setStats(prev => ({ ...prev, totalLands: prev.totalLands - 1 }))
          showSuccess(`Land "${land.name}" deleted successfully`)
        } else {
          showSuccess("Error deleting land", true)
        }
      } catch (error) {
        console.error('Error deleting land:', error)
        showSuccess("Error deleting land", true)
      }
    }
  }

  // Edit/Delete functions for crops
  const handleEditCrop = (cropId: number) => {
    const crop = crops.find(c => c.id === cropId)
    if (!crop) return

    const newName = prompt(`Edit crop name (current: ${crop.name}):`, crop.name)
    const newVariety = prompt(`Edit variety (current: ${crop.variety || 'Standard'}):`, crop.variety || 'Standard')
    const newHealth = prompt(`Edit health status (excellent/good/fair/poor):`, crop.health)
    const newEstimatedYield = prompt(`Edit estimated yield in KG (current: ${((crop.estimated_yield || 0) * 1000).toLocaleString()} KG):`, ((crop.estimated_yield || 0) * 1000).toString())

    if (newName && newHealth && newEstimatedYield) {
      setCrops(prev => prev.map(c => 
        c.id === cropId 
          ? { 
              ...c, 
              name: newName, 
              variety: newVariety || undefined, 
              health: newHealth, 
              estimated_yield: parseFloat(newEstimatedYield) / 1000 // Convert KG to tons
            } 
          : c
      ))
      showSuccess(`Crop "${crop.name}" updated successfully`)
    }
  }

  const handleDeleteCrop = async (cropId: number) => {
    const crop = crops.find(c => c.id === cropId)
    if (!crop) return

    if (confirm(`Are you sure you want to delete crop "${crop.name}"? This action cannot be undone.`)) {
      try {
        const userId = currentUser?.id
        const response = await fetch(`/api/farmer/crops?cropId=${cropId}&farmerId=${userId}`, {
          method: 'DELETE'
        })
        
        if (response.ok) {
          setCrops(prev => prev.filter(c => c.id !== cropId))
          setStats(prev => ({ ...prev, activeCrops: prev.activeCrops - 1 }))
          showSuccess(`Crop "${crop.name}" deleted successfully`)
        } else {
          showSuccess("Error deleting crop", true)
        }
      } catch (error) {
        console.error('Error deleting crop:', error)
        showSuccess("Error deleting crop", true)
      }
    }
  }

  // Edit/Delete functions for harvests
  const handleEditHarvest = (harvestId: number) => {
    const harvest = harvests.find(h => h.id === harvestId)
    if (!harvest) return

    const newQuantity = prompt(`Edit harvest quantity (current: ${harvest.quantity}):`, harvest.quantity.toString())
    const newQuality = prompt(`Edit quality grade (A/B/C/Organic):`, harvest.quality_grade)
    const newNotes = prompt(`Edit notes:`, harvest.notes || '')

    if (newQuantity && newQuality) {
      setHarvests(prev => prev.map(h => 
        h.id === harvestId 
          ? { 
              ...h, 
              quantity: parseFloat(newQuantity), 
              quality_grade: newQuality, 
              notes: newNotes || undefined
            } 
          : h
      ))
      showSuccess(`Harvest record updated successfully`)
    }
  }

  const handleDeleteHarvest = async (harvestId: number) => {
    const harvest = harvests.find(h => h.id === harvestId)
    if (!harvest) return

    if (confirm(`Are you sure you want to delete this harvest record for "${harvest.crop_name}"?`)) {
      try {
        const userId = currentUser?.id
        const response = await fetch(`/api/farmer/harvests?harvestId=${harvestId}&farmerId=${userId}`, {
          method: 'DELETE'
        })
        
        if (response.ok) {
          setHarvests(prev => prev.filter(h => h.id !== harvestId))
          showSuccess(`Harvest record deleted successfully`)
        } else {
          showSuccess("Error deleting harvest", true)
        }
      } catch (error) {
        console.error('Error deleting harvest:', error)
        showSuccess("Error deleting harvest", true)
      }
    }
  }

  const handleDeleteProduct = async (productId: string) => {
    const product = products.find(p => p.id === productId)
    if (!product) return

    if (confirm(`Are you sure you want to delete product "${product.productName}"?`)) {
      try {
        const userId = currentUser?.id
        const response = await fetch(`/api/farmer/products?productId=${productId}&farmerId=${userId}`, {
          method: 'DELETE'
        })
        
        if (response.ok) {
          setProducts(products.filter(p => p.id !== productId))
          showSuccess("Product deleted successfully")
        } else {
          showSuccess("Error deleting product", true)
        }
      } catch (error) {
        console.error('Error deleting product:', error)
        showSuccess("Error deleting product", true)
      }
    }
  }

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      // Validate required fields
      if (!productForm.name) {
        showSuccess("Please enter a product name", true)
        return
      }
      
      if (!productForm.quantity || !productForm.unit_price) {
        showSuccess("Please fill in quantity and price", true)
        return
      }

      // Get the selected harvest info
      const selectedHarvest = harvests.find(h => h.id.toString() === productForm.harvest_id)
      
      const productData = {
        farmer_id: currentUser?.id,
        product_name: productForm.name.trim(),
        harvest_id: productForm.harvest_id || null,
        quantity: productForm.quantity,
        unit: productForm.unit,
        unit_price: productForm.unit_price,
        quality_grade: productForm.quality_grade,
        description: productForm.description?.trim() || null,
        image_url: productForm.image_url || null,
        // Include harvest crop info if available
        crop_name: selectedHarvest?.crop_name || null,
      }
      
      console.log('Product data to send:', productData)
      
      const response = await fetch('/api/farmer/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(productData)
      })
      
      const result = await response.json()
      console.log('Product creation result:', result)
      
      if (result.success) {
        // Reload products list
        await loadProducts()
        
        // Clear form and close modal
        setProductForm({
          name: "",
          harvest_id: "",
          quantity: "",
          unit: "kg",
          unit_price: "",
          quality_grade: "A",
          description: "",
          image_url: "",
          image_file: null,
        })
        setShowAddProduct(false)
        
        showSuccess("Product added successfully!")
      } else {
        const errorMsg = result.error || 'Unknown error'
        console.error('Error adding product:', errorMsg)
        showSuccess("Error adding product: " + errorMsg, true)
      }
    } catch (error: any) {
      console.error('Error adding product:', error)
      showSuccess("Error adding product: " + (error?.message || 'Unknown error'), true)
    }
  }

  const logout = () => {
    localStorage.removeItem("hams_user")
    router.push("/")
  }

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Success Message */}
      {successMessage && (
        <div className="fixed top-4 right-4 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg z-50 flex items-center">
          <CheckCircle className="h-5 w-5 mr-2" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-lg transform ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 transition-transform duration-200`}
      >
        <div className="flex items-center justify-center h-16 border-b">
          <Leaf className="h-8 w-8 text-green-600 mr-2" />
          <span className="text-xl font-bold">HAMS Farmer</span>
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
            onClick={() => setActiveSection("land")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "land" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <MapPin className="h-5 w-5 mr-3" />
            Land Management
          </button>
          <button
            onClick={() => setActiveSection("crops")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "crops" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <Leaf className="h-5 w-5 mr-3" />
            Crop Management
          </button>
          <button
            onClick={() => setActiveSection("harvest")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "harvest" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <Package className="h-5 w-5 mr-3" />
            Harvest Records
          </button>
          <button
            onClick={() => setActiveSection("sales")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "sales" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <ShoppingCart className="h-5 w-5 mr-3" />
            Sales & Finance
          </button>
          <button
            onClick={() => setActiveSection("equipment")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "equipment" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <Settings className="h-5 w-5 mr-3" />
            Equipment
          </button>
          <button
            onClick={() => setActiveSection("products")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "products" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <Package className="h-5 w-5 mr-3" />
            Products
          </button>

          <button
            onClick={() => setActiveSection("analytics")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "analytics" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <TrendingUp className="h-5 w-5 mr-3" />
            Analytics
          </button>



          <button
            onClick={() => setActiveSection("help")}
            className={`w-full flex items-center px-6 py-3 text-left hover:bg-green-50 hover:text-green-600 ${activeSection === "help" ? "bg-green-600 text-white" : "text-gray-700"}`}
          >
            <HelpCircle className="h-5 w-5 mr-3" />
            Help & Support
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
              <h1 className="text-2xl font-bold text-gray-900">Farmer Dashboard</h1>
            </div>
            <div className="flex items-center space-x-4">
              <NotificationDropdown 
                userId={currentUser?.fullName?.replace(/\s+/g, '_').toLowerCase() || 'farmer001'} 
                userRole="farmer"
              />
              <div className="flex items-center space-x-2">
                <div className="h-8 w-8 bg-green-100 rounded-full flex items-center justify-center">
                  <User className="h-4 w-4 text-green-600" />
                </div>
                <span className="text-sm font-medium">{currentUser?.fullName || "Farmer User"}</span>
                <Button variant="ghost" size="sm" onClick={logout} className="text-red-600 hover:text-red-800">
                  Logout
                </Button>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}

        {/* Analytics Section */}
        {activeSection === "analytics" && (
          <ErrorBoundary fallback={
            <div className="text-center py-12">
              <p className="text-gray-500">Analytics temporarily unavailable</p>
            </div>
          }>
            <AnalyticsSection 
              currentUser={currentUser}
              lands={lands}
              crops={crops}
              harvests={harvests}
              stats={stats}
            />
          </ErrorBoundary>
        )}



        {/* Enhanced Dashboard Section */}
        {activeSection === "dashboard" && (
          <div>
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Land Area</p>
                      <p className="text-3xl font-bold text-gray-900">{lands.length} land</p>
                      <p className="text-sm text-green-600">+{lands.length} parcels</p>
                    </div>
                    <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                      <MapPin className="h-6 w-6 text-green-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Active Crops</p>
                      <p className="text-3xl font-bold text-gray-900">{crops.length}</p>
                      <p className="text-sm text-blue-600">+{crops.length} varieties</p>
                    </div>
                    <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Leaf className="h-6 w-6 text-blue-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Monthly Revenue</p>
                      <p className="text-3xl font-bold text-gray-900">Rs. {calculateSalesStats().monthlySales.toLocaleString()}</p>
                      <p className="text-sm text-green-600">+{Math.round((calculateSalesStats().monthlySales / Math.max(calculateSalesStats().totalSales, 1)) * 100)}% vs last month</p>
                    </div>
                    <div className="h-12 w-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                      <DollarSign className="h-6 w-6 text-yellow-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Crop Value</p>
                      <p className="text-3xl font-bold text-gray-900">Rs. {(() => {
                        let totalValue = 0
                        crops.forEach(crop => {
                          const estimatedYieldKG = (crop.estimated_yield || 0) * 1000
                          let pricePerKG = 150
                          if (crop.name?.toLowerCase().includes('rice')) pricePerKG = 120
                          else if (crop.name?.toLowerCase().includes('vegetable') || crop.name?.toLowerCase().includes('veg')) pricePerKG = 200
                          else if (crop.name?.toLowerCase().includes('fruit') || crop.name?.toLowerCase().includes('mango') || crop.name?.toLowerCase().includes('banana')) pricePerKG = 300
                          totalValue += estimatedYieldKG * pricePerKG
                        })
                        return totalValue.toLocaleString()
                      })()}</p>
                      <p className="text-sm text-green-600">Estimated market value</p>
                    </div>
                    <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
                      <Leaf className="h-6 w-6 text-purple-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Quick Actions & Quick View */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Button
                      variant="outline"
                      className="flex flex-col items-center p-4 h-auto bg-green-50 text-green-700 hover:bg-green-100"
                      onClick={() => setShowAddLand(true)}
                    >
                      <MapPin className="h-8 w-8 mb-2" />
                      <span className="text-sm font-medium">Add Land</span>
                    </Button>

                    <Button
                      variant="outline"
                      className="flex flex-col items-center p-4 h-auto bg-yellow-50 text-yellow-700 hover:bg-yellow-100"
                      onClick={() => setShowAddSale(true)}
                    >
                      <ShoppingCart className="h-8 w-8 mb-2" />
                      <span className="text-sm font-medium">Record Sale</span>
                    </Button>

                    <Button
                      variant="outline"
                      className="flex flex-col items-center p-4 h-auto bg-blue-50 text-blue-700 hover:bg-blue-100"
                      onClick={() => router.push('/marketplace')}
                    >
                      <ExternalLink className="h-8 w-8 mb-2" />
                      <span className="text-sm font-medium">Marketplace</span>
                    </Button>

                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Today's Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Irrigation Needed</span>
                    <span className="text-sm font-medium text-green-600">Low</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Harvest Ready</span>
                    <span className="text-sm font-medium">{crops.filter(c => c.expected_harvest_date && new Date(c.expected_harvest_date) <= new Date()).length} fields</span>
                  </div>
                  {crops.length > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Top Crop</span>
                      <span className="text-sm font-medium text-green-600">
                        {(() => {
                          const cropYields: { [key: string]: number } = {}
                          crops.forEach(crop => {
                            const cropName = crop.name || 'Unknown'
                            cropYields[cropName] = (cropYields[cropName] || 0) + ((crop.estimated_yield || 0) * 1000)
                          })
                          const topCropName = Object.keys(cropYields).reduce((a, b) => cropYields[a] > cropYields[b] ? a : b)
                          return topCropName
                        })()}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity Feed */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="text-center py-8">
                    <p className="text-gray-500">No recent activity</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Land Management Section */}
        {activeSection === "land" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">Land Management</h2>
              <Button onClick={() => setShowAddLand(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Register New Land
              </Button>
            </div>

            {/* Land Management Tasks */}
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border">
              <h3 className="font-semibold text-blue-900 mb-3">Land Management Tasks</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    lands.length > 0 ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    lands.length > 0 ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Register Land ({lands.length} registered)
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    crops.length > 0 ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    crops.length > 0 ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Assign Crops to Land ({crops.filter(c => c.land_name).length} assigned)
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    harvests.length > 0 ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    harvests.length > 0 ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Record Harvests ({harvests.length} recorded)
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <div className="grid grid-cols-1 gap-6">
                  {lands.map((land) => (
                <Card key={land.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-semibold">{land.name}</h3>
                        <p className="text-sm text-gray-600 flex items-center mt-1">
                          <MapPin className="h-4 w-4 mr-1" />
                          {land.location}
                        </p>
                      </div>
                      <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded">
                        {land.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                      <div>
                        <span className="font-medium">Size:</span>
                        <p className="text-gray-600">{land.size} acres</p>
                      </div>
                      <div>
                        <span className="font-medium">Type:</span>
                        <p className="text-gray-600">{land.type}</p>
                      </div>
                      <div>
                        <span className="font-medium">Cultivated:</span>
                        <p className="text-gray-600">{land.cultivated_area?.toFixed(2) || 0} acres</p>
                      </div>
                      <div>
                        <span className="font-medium">Available:</span>
                        <p className={`${(land.available_area || 0) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {(land.available_area || 0).toFixed(2)} acres
                        </p>
                      </div>
                    </div>
                    {/* Show associated crops */}
                    <div className="mb-4">
                      <span className="font-medium text-sm">Associated Crops:</span>
                      <div className="mt-1">
                        {crops.filter(c => c.land_name === land.name).length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {crops.filter(c => c.land_name === land.name).map(crop => (
                              <span key={crop.id} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                                {crop.name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-gray-500">No crops assigned yet</p>
                        )}
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1 bg-transparent"
                        onClick={() => handleEditLand(land.id)}
                      >
                        <Edit className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1 bg-transparent text-red-600 hover:text-red-800"
                        onClick={() => handleDeleteLand(land.id)}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
                  {lands.length === 0 && (
                    <div className="col-span-full text-center py-12">
                      <MapPin className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold mb-2">No lands registered yet</h3>
                      <p className="text-gray-600 mb-4">Start by registering your first land parcel.</p>
                      <Button onClick={() => setShowAddLand(true)}>Register Land</Button>
                    </div>
                  )}
                </div>
              </div>
              <div className="lg:col-span-1">
                <ErrorBoundary fallback={
                  <div className="text-center py-8">
                    <p className="text-gray-500">Activity feed temporarily unavailable</p>
                  </div>
                }>
                  <ActivityFeed 
                    farmerId={currentUser?.id || ''} 
                    section="land" 
                    title="Land Activities" 
                    limit={15}
                  />
                </ErrorBoundary>
              </div>
            </div>
          </div>
        )}

        {/* Crops Management Section */}
        {activeSection === "crops" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">Crop Management</h2>
              <Button onClick={() => setShowAddCrop(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add New Crop
              </Button>
            </div>

            {/* Crop Management Tasks */}
            <div className="mb-6 p-4 bg-green-50 rounded-lg border">
              <h3 className="font-semibold text-green-900 mb-3">Crop Management Tasks</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    crops.length > 0 ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    crops.length > 0 ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Plant Crops ({crops.length} planted)
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    lands.length > 0 ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    lands.length > 0 ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Assign to Land ({crops.filter(c => c.land_name).length} assigned)
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    harvests.length > 0 ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    harvests.length > 0 ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Harvest Ready ({crops.filter(c => c.expected_harvest_date && new Date(c.expected_harvest_date) <= new Date()).length} ready)
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-3">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {crops.map((crop) => (
                <Card key={crop.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-semibold">{crop.name}</h3>
                        <p className="text-sm text-gray-600">
                          {crop.variety || "Standard"} • {crop.land_name || "No land assigned"}
                        </p>
                      </div>
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded">
                        {crop.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                      <div>
                        <span className="font-medium">Area:</span>
                        <p className="text-gray-600">{crop.area || 0} acres</p>
                      </div>
                      <div>
                        <span className="font-medium">Stage:</span>
                        <p className="text-gray-600">{crop.stage || "Growing"}</p>
                      </div>
                      <div>
                        <span className="font-medium">Health:</span>
                        <p
                          className={
                            crop.health === "excellent" ? "text-green-600" :
                            crop.health === "good" ? "text-blue-600" :
                            crop.health === "fair" ? "text-yellow-600" :
                            "text-red-600"
                          }
                        >
                          {crop.health}
                        </p>
                      </div>
                      <div>
                        <span className="font-medium">Est. Yield:</span>
                        <p className="text-gray-600">{((crop.estimated_yield || 0)).toLocaleString()} kg</p>
                      </div>
                    </div>
                    {crop.planted_date && (
                      <div className="text-sm mb-4">
                        <div className="flex justify-between mb-1">
                          <span className="font-medium">Planted:</span>
                          <span className="text-gray-600">{crop.planted_date}</span>
                        </div>
                        {crop.expected_harvest_date && (
                          <div className="flex justify-between">
                            <span className="font-medium">Harvest:</span>
                            <span className="text-gray-600">{crop.expected_harvest_date}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {/* Show associated harvests */}
                    <div className="mb-4">
                      <span className="font-medium text-sm">Harvest Records:</span>
                      <div className="mt-1">
                        {harvests.filter(h => h.crop_name === crop.name).length > 0 ? (
                          <div className="space-y-1">
                            {harvests.filter(h => h.crop_name === crop.name).map(harvest => (
                              <div key={harvest.id} className="flex justify-between text-xs bg-green-50 p-2 rounded">
                                <span>{harvest.harvest_date}</span>
                                <span>{harvest.quantity} kg</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-gray-500">No harvest records yet</p>
                        )}
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1 bg-transparent"
                        onClick={() => handleEditCrop(crop.id)}
                      >
                        <Edit className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1 bg-transparent text-red-600 hover:text-red-800"
                        onClick={() => handleDeleteCrop(crop.id)}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
                  {crops.length === 0 && (
                    <div className="col-span-full text-center py-12">
                      <Leaf className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold mb-2">No crops planted yet</h3>
                      <p className="text-gray-600 mb-4">Start by adding your first crop to track your farming progress.</p>
                      <Button onClick={() => setShowAddCrop(true)}>Add Crop</Button>
                    </div>
                  )}
                </div>
              </div>
              <div className="lg:col-span-1">
                <ErrorBoundary fallback={
                  <div className="text-center py-8">
                    <p className="text-gray-500">Activity feed temporarily unavailable</p>
                  </div>
                }>
                  <ActivityFeed 
                    farmerId={currentUser?.id || ''} 
                    section="crop" 
                    title="Crop Activities" 
                    limit={15}
                  />
                </ErrorBoundary>
              </div>
            </div>
          </div>
        )}

        {/* Sales & Finance Section */}
        {activeSection === "sales" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">Sales & Finance</h2>
              <div className="flex space-x-2">
                <Button 
                  variant="outline" 
                  onClick={loadSalesRecords}
                  disabled={isLoadingSales}
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${isLoadingSales ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>
            </div>

            {/* Sales Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Earnings</p>
                      <p className="text-3xl font-bold text-gray-900">Rs. {calculateSalesStats().totalSales.toLocaleString()}</p>
                      <p className="text-sm text-green-600">All time</p>
                    </div>
                    <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                      <DollarSign className="h-6 w-6 text-green-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Monthly Earnings</p>
                      <p className="text-3xl font-bold text-gray-900">Rs. {calculateSalesStats().monthlySales.toLocaleString()}</p>
                      <p className="text-sm text-blue-600">This month</p>
                    </div>
                    <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                      <TrendingUp className="h-6 w-6 text-blue-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Transactions</p>
                      <p className="text-3xl font-bold text-gray-900">{calculateSalesStats().totalTransactions}</p>
                      <p className="text-sm text-purple-600">Orders</p>
                    </div>
                    <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
                      <ShoppingCart className="h-6 w-6 text-purple-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sales Records */}
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle>Recent Sales History</CardTitle>
                  <span className="text-sm text-gray-500">
                    {salesRecords.length} {salesRecords.length === 1 ? 'sale' : 'sales'}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingSales ? (
                  <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="animate-pulse">
                        <div className="flex justify-between items-center p-4 border rounded">
                          <div className="space-y-2">
                            <div className="h-4 bg-gray-200 rounded w-32"></div>
                            <div className="h-3 bg-gray-200 rounded w-24"></div>
                          </div>
                          <div className="h-6 bg-gray-200 rounded w-16"></div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : salesRecords.length > 0 ? (
                  <div className="space-y-4">
                    {salesRecords.map((sale) => (
                      <div key={sale.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                        <div className="flex justify-between items-start">
                          <div className="space-y-1">
                            <h4 className="font-semibold">{sale.productName}</h4>
                            <p className="text-sm text-gray-600">
                              Customer: {sale.customerName}
                            </p>
                            <div className="flex items-center space-x-4 text-sm text-gray-500">
                              <span>Qty: {sale.quantity} kg</span>
                              <span>Price: Rs. {sale.unitPrice}/kg</span>
                              <span>Date: {new Date(sale.purchaseDate).toLocaleDateString()}</span>
                            </div>
                            {sale.deliveryAddress && (
                              <p className="text-sm text-gray-500">
                                Address: {sale.deliveryAddress}
                              </p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-lg text-green-600">
                              Rs. {sale.totalPrice.toLocaleString()}
                            </p>
                            <div className="flex flex-col items-end space-y-1 mt-2">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                sale.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                                sale.status === 'shipped' ? 'bg-blue-100 text-blue-800' :
                                sale.status === 'delivered' ? 'bg-purple-100 text-purple-800' :
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                                {sale.status.charAt(0).toUpperCase() + sale.status.slice(1)}
                              </span>
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                sale.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {sale.paymentStatus.charAt(0).toUpperCase() + sale.paymentStatus.slice(1)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <ShoppingCart className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No sales yet</h3>
                    <p className="text-gray-600 mb-4">
                      When customers purchase your harvest through the marketplace, your sales will appear here.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Notifications */}
            {notifications.length > 0 && (
              <Card className="mt-6">
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <CardTitle>Recent Notifications</CardTitle>
                    <span className="text-sm text-gray-500">
                      {notifications.filter(n => !n.read).length} unread
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {notifications.slice(0, 5).map((notification) => (
                      <div
                        key={notification.id}
                        className={`p-3 border-l-4 rounded-r ${
                          !notification.read ? 'bg-blue-50 border-blue-400' : 'bg-gray-50 border-gray-300'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <h5 className="font-medium">{notification.title}</h5>
                            <p className="text-sm text-gray-600 mt-1">{notification.message}</p>
                            <p className="text-xs text-gray-500 mt-2">
                              {new Date(notification.timestamp).toLocaleDateString()} at {' '}
                              {new Date(notification.timestamp).toLocaleTimeString()}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            {!notification.read && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => markNotificationAsRead(notification.id)}
                                className="text-blue-600 hover:text-blue-800"
                              >
                                Mark Read
                              </Button>
                            )}
                            <span className={`px-2 py-1 text-xs rounded-full ${
                              notification.severity === 'success' ? 'bg-green-100 text-green-800' :
                              notification.severity === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                              notification.severity === 'error' ? 'bg-red-100 text-red-800' :
                              'bg-blue-100 text-blue-800'
                            }`}>
                              {notification.severity.toUpperCase()}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Equipment Section */}
        {activeSection === "equipment" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">Equipment Management</h2>
              <Button onClick={() => setShowAddEquipment(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Equipment
              </Button>
            </div>

            <div className="text-center py-12">
              <Settings className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No equipment registered</h3>
              <p className="text-gray-600 mb-4">Start by adding your first equipment.</p>
              <Button onClick={() => setShowAddEquipment(true)}>Add Equipment</Button>
            </div>
          </div>
        )}

        {/* Products Section */}
        {activeSection === "products" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">My Products</h2>
              <Button onClick={() => setShowAddProduct(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add New Product
              </Button>
            </div>

            {/* Products Management Tasks */}
            <div className="mb-6 p-4 bg-purple-50 rounded-lg border">
              <h3 className="font-semibold text-purple-900 mb-3">Product Management</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    products.length > 0 ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    products.length > 0 ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Add Products ({products.length} products)
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    harvests.length > 0 ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    harvests.length > 0 ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Link to Harvests ({products.filter(p => p.harvestDate).length} linked)
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className={`h-5 w-5 ${
                    products.some(p => p.imageUrl) ? 'text-green-600' : 'text-gray-400'
                  }`} />
                  <span className={`text-sm ${
                    products.some(p => p.imageUrl) ? 'text-green-800' : 'text-gray-600'
                  }`}>
                    Add Product Photos ({products.filter(p => p.imageUrl).length} with photos)
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-3">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {products.length === 0 ? (
                    <div className="col-span-full text-center py-12">
                      <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold mb-2">No products added yet</h3>
                      <p className="text-gray-600 mb-4">Start by adding your first product to sell in the marketplace.</p>
                      <Button onClick={() => setShowAddProduct(true)}>Add Product</Button>
                    </div>
                  ) : (
                    products.map((product) => (
                      <Card key={product.id} className="hover:shadow-lg transition-shadow">
                        <CardContent className="p-6">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h3 className="text-lg font-semibold">{product.productName || 'Unnamed Product'}</h3>
                              <p className="text-sm text-gray-600">
                                {product.productCategory || 'General'} • {product.variety || 'Standard'}
                              </p>
                            </div>
                            <span className={`px-2 py-1 text-xs font-medium rounded ${
                              product.stockStatus === 'in_stock' ? 'bg-green-100 text-green-800' :
                              product.stockStatus === 'low_stock' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {product.stockStatus === 'in_stock' ? 'In Stock' :
                               product.stockStatus === 'low_stock' ? 'Low Stock' :
                               'Out of Stock'}
                            </span>
                          </div>
                          
                          {/* Product Image */}
                          {product.imageUrl && (
                            <div className="mb-4">
                              <img 
                                src={product.imageUrl} 
                                alt={product.productName}
                                className="w-full h-40 object-cover rounded-lg"
                              />
                            </div>
                          )}
                          
                          <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                            <div>
                              <span className="font-medium">Quantity:</span>
                              <p className="text-gray-600">
                                {product.quantity?.toLocaleString() || 0} {product.unit || 'kg'}
                              </p>
                            </div>
                            <div>
                              <span className="font-medium">Price:</span>
                              <p className="text-gray-600">
                                Rs. {product.unitPrice?.toLocaleString() || 0}/{product.unit || 'kg'}
                              </p>
                            </div>
                            <div>
                              <span className="font-medium">Quality:</span>
                              <p className="text-gray-600">Grade {product.qualityGrade || 'A'}</p>
                            </div>
                            <div>
                              <span className="font-medium">Harvest Date:</span>
                              <p className="text-gray-600">{product.harvestDate ? new Date(product.harvestDate).toLocaleDateString() : 'Not linked'}</p>
                            </div>
                          </div>
                          
                          {product.description && (
                            <div className="text-sm mb-4">
                              <span className="font-medium">Description:</span>
                              <p className="text-gray-600 text-xs">{product.description}</p>
                            </div>
                          )}
                          
                          <div className="flex space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1 bg-transparent"
                              onClick={() => {
                                // Edit product logic
                                const newName = prompt('Edit product name:', product.productName)
                                if (newName) {
                                  setProducts(products.map(p => 
                                    p.id === product.id ? { ...p, productName: newName } : p
                                  ))
                                  showSuccess('Product updated successfully')
                                }
                              }}
                            >
                              <Edit className="h-4 w-4 mr-1" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1 bg-transparent text-red-600 hover:text-red-800"
                              onClick={() => handleDeleteProduct(product.id)}
                            >
                              <Trash2 className="h-4 w-4 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </div>
              <div className="lg:col-span-1">
                <ErrorBoundary fallback={
                  <div className="text-center py-8">
                    <p className="text-gray-500">Activity feed temporarily unavailable</p>
                  </div>
                }>
                  <ActivityFeed
                    farmerId={currentUser?.id || ''}
                    section="harvest"
                    title="Product Activities"
                    limit={15}
                  />
                </ErrorBoundary>
              </div>
            </div>
          </div>
        )}

        {/* Harvest Management Section */}
        {activeSection === "harvest" && (
          <ErrorBoundary fallback={
            <div className="text-center py-12">
              <p className="text-gray-500">Harvest section temporarily unavailable</p>
              <p className="text-sm text-gray-400 mt-2">Please try refreshing the page or contact support if the issue persists</p>
            </div>
          }>
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Harvest Records</h2>
                <Button onClick={() => setShowAddHarvest(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Record New Harvest
                </Button>
              </div>

              {/* Harvest Management Tasks */}
              <div className="mb-6 p-4 bg-amber-50 rounded-lg border">
                <h3 className="font-semibold text-amber-900 mb-3">Harvest Management Tasks</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className={`h-5 w-5 ${
                      harvests.length > 0 ? 'text-green-600' : 'text-gray-400'
                    }`} />
                    <span className={`text-sm ${
                      harvests.length > 0 ? 'text-green-800' : 'text-gray-600'
                    }`}>
                      Record Harvests ({harvests.length} recorded)
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className={`h-5 w-5 ${
                      crops.length > 0 ? 'text-green-600' : 'text-gray-400'
                    }`} />
                    <span className={`text-sm ${
                      crops.length > 0 ? 'text-green-800' : 'text-gray-600'
                    }`}>
                      Available Crops ({crops.length} planted)
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className={`h-5 w-5 ${
                      salesRecords.length > 0 ? 'text-green-600' : 'text-gray-400'
                    }`} />
                    <span className={`text-sm ${
                      salesRecords.length > 0 ? 'text-green-800' : 'text-gray-600'
                    }`}>
                      Sales Records ({salesRecords.length} sold)
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-3">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    {harvests.length === 0 ? (
                      <div className="col-span-full text-center py-12">
                        <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold mb-2">No harvest records found</h3>
                        <p className="text-gray-600 mb-4">Start by recording your first harvest from your planted crops.</p>
                        <Button onClick={() => setShowAddHarvest(true)}>Record Harvest</Button>
                      </div>
                    ) : (
                      harvests.map((harvest) => (
                        <Card key={harvest.id} className="hover:shadow-lg transition-shadow">
                          <CardContent className="p-6">
                            <div className="flex justify-between items-start mb-4">
                              <div>
                                <h3 className="text-lg font-semibold">{harvest.crop_name || 'Unknown Crop'}</h3>
                                <p className="text-sm text-gray-600">
                                  {harvest.crop_variety || "Standard"} • {harvest.land_name || 'Unknown Land'}
                                </p>
                              </div>
                              <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded">
                                {harvest.status || 'completed'}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                              <div>
                                <span className="font-medium">Quantity:</span>
                                <p className="text-gray-600">
                                  {harvest.quantity || 0} {harvest.unit || 'kg'}
                                </p>
                              </div>
                              <div>
                                <span className="font-medium">Quality:</span>
                                <p className="text-gray-600">Grade {harvest.quality_grade || 'A'}</p>
                              </div>
                              <div>
                                <span className="font-medium">Date:</span>
                                <p className="text-gray-600">{harvest.harvest_date || 'Unknown'}</p>
                              </div>
                              <div>
                                <span className="font-medium">Land:</span>
                                <p className="text-gray-600">{harvest.land_name || 'Unknown'}</p>
                              </div>
                            </div>
                            {harvest.notes && (
                              <div className="text-sm mb-4">
                                <span className="font-medium">Notes:</span>
                                <p className="text-gray-600 text-xs">{harvest.notes}</p>
                              </div>
                            )}
                            <div className="flex space-x-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 bg-transparent"
                                onClick={() => handleEditHarvest(harvest.id)}
                              >
                                <Edit className="h-4 w-4 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 bg-transparent text-red-600 hover:text-red-800"
                                onClick={() => handleDeleteHarvest(harvest.id)}
                              >
                                <Trash2 className="h-4 w-4 mr-1" />
                                Delete
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    )}
                  </div>
                </div>
                <div className="lg:col-span-1">
                  <ErrorBoundary fallback={
                    <div className="text-center py-8">
                      <p className="text-gray-500">Activity feed temporarily unavailable</p>
                    </div>
                  }>
                    <ActivityFeed
                      farmerId={currentUser?.id || ''}
                      section="harvest"
                      title="Harvest Activities"
                      limit={15}
                    />
                  </ErrorBoundary>
                </div>
              </div>
            </div>
          </ErrorBoundary>
        )}



        {/* Help & Support Section */}
        {activeSection === "help" && (
          <div>
            <h2 className="text-2xl font-bold mb-6">Help & Support Center</h2>
            <HelpCenter />
          </div>
        )}
      </div>

      {/* Add Land Modal */}
      <Dialog open={showAddLand} onOpenChange={setShowAddLand}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Register New Land</DialogTitle>
            <DialogDescription>Add a new land parcel to your farm in Grama Sewa Division 131</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddLand} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="landName">Land Name *</Label>
                <Input
                  id="landName"
                  value={landForm.name}
                  onChange={(e) => setLandForm({ ...landForm, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="landSize">Size (acres) *</Label>
                <Input
                  id="landSize"
                  type="number"
                  step="0.1"
                  value={landForm.size}
                  onChange={(e) => setLandForm({ ...landForm, size: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="landType">Land Type *</Label>
                <Select value={landForm.type} onValueChange={(value) => setLandForm({ ...landForm, type: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paddy">Paddy Field</SelectItem>
                    <SelectItem value="vegetable">Vegetable Plot</SelectItem>
                    <SelectItem value="orchard">Orchard</SelectItem>
                    <SelectItem value="mixed">Mixed Farming</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="landLocation">Location *</Label>
                <Input
                  id="landLocation"
                  value={landForm.location}
                  onChange={(e) => setLandForm({ ...landForm, location: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="landSoilType">Soil Type</Label>
                <Select
                  value={landForm.soil_type}
                  onValueChange={(value) => setLandForm({ ...landForm, soil_type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Soil Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="clay">Clay</SelectItem>
                    <SelectItem value="clay-loam">Clay Loam</SelectItem>
                    <SelectItem value="sandy-loam">Sandy Loam</SelectItem>
                    <SelectItem value="red-earth">Red Earth</SelectItem>
                    <SelectItem value="alluvial">Alluvial</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="gramaSewaDivision">Grama Sewa Division *</Label>
                <Select
                  value={landForm.gramaSewaDivision || ""}
                  onValueChange={(value) => setLandForm({ ...landForm, gramaSewaDivision: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select GSD" />
                  </SelectTrigger>
                  <SelectContent className="max-h-60 overflow-y-auto">
                    {Array.from({ length: 131 }, (_, i) => i + 1).map((gsd) => (
                      <SelectItem key={gsd} value={gsd.toString()}>
                        GSD {gsd}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="landDescription">Description</Label>
                <Textarea
                  id="landDescription"
                  rows={3}
                  value={landForm.description}
                  onChange={(e) => setLandForm({ ...landForm, description: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end space-x-4">
              <Button type="button" variant="outline" onClick={() => setShowAddLand(false)}>
                Cancel
              </Button>
              <Button type="submit">Register Land</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Crop Modal */}
      <Dialog open={showAddCrop} onOpenChange={setShowAddCrop}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Crop</DialogTitle>
            <DialogDescription>Add a new crop to your farming records</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddCrop} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="cropName">Crop Name *</Label>
                <Input
                  id="cropName"
                  value={cropForm.name}
                  onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="cropVariety">Variety</Label>
                <Input
                  id="cropVariety"
                  value={cropForm.variety}
                  onChange={(e) => setCropForm({ ...cropForm, variety: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="cropLand">Land Field</Label>
                <Select
                  value={cropForm.land_id}
                  onValueChange={(value) => setCropForm({ ...cropForm, land_id: value === "none" ? "" : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Land (Optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Land Assigned</SelectItem>
                    {lands.map((land) => (
                      <SelectItem key={land.id} value={land.id.toString()}>
                        {land.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="cropArea">Area (acres)</Label>
                <Input
                  id="cropArea"
                  type="number"
                  step="0.1"
                  value={cropForm.area}
                  onChange={(e) => setCropForm({ ...cropForm, area: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="cropPlantedDate">Planting Date</Label>
                <Input
                  id="cropPlantedDate"
                  type="date"
                  value={cropForm.planted_date}
                  onChange={(e) => setCropForm({ ...cropForm, planted_date: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="cropHarvestDate">Expected Harvest Date</Label>
                <Input
                  id="cropHarvestDate"
                  type="date"
                  value={cropForm.expected_harvest_date}
                  onChange={(e) => setCropForm({ ...cropForm, expected_harvest_date: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="cropEstimatedYield">Estimated Yield (KG)</Label>
                <Input
                  id="cropEstimatedYield"
                  type="number"
                  step="1"
                  placeholder="Enter quantity in KG"
                  value={cropForm.estimated_yield}
                  onChange={(e) => setCropForm({ ...cropForm, estimated_yield: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="cropHealth">Health Status</Label>
                <Select value={cropForm.health} onValueChange={(value) => setCropForm({ ...cropForm, health: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="excellent">Excellent</SelectItem>
                    <SelectItem value="good">Good</SelectItem>
                    <SelectItem value="fair">Fair</SelectItem>
                    <SelectItem value="poor">Poor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="cropNotes">Notes</Label>
                <Textarea
                  id="cropNotes"
                  rows={3}
                  value={cropForm.notes}
                  onChange={(e) => setCropForm({ ...cropForm, notes: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end space-x-4">
              <Button type="button" variant="outline" onClick={() => setShowAddCrop(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Crop</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Sale Modal */}
      <Dialog open={showAddSale} onOpenChange={setShowAddSale}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Record New Sale</DialogTitle>
            <DialogDescription>Record a new sale transaction</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddSale} className="space-y-4">
            <div>
              <Label htmlFor="saleProduct">Product *</Label>
              <Input
                id="saleProduct"
                value={saleForm.product}
                onChange={(e) => setSaleForm({ ...saleForm, product: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="saleQuantity">Quantity (kg) *</Label>
                <Input
                  id="saleQuantity"
                  type="number"
                  step="0.1"
                  value={saleForm.quantity}
                  onChange={(e) => setSaleForm({ ...saleForm, quantity: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="saleUnitPrice">Unit Price (Rs.) *</Label>
                <Input
                  id="saleUnitPrice"
                  type="number"
                  step="0.01"
                  value={saleForm.unit_price}
                  onChange={(e) => setSaleForm({ ...saleForm, unit_price: e.target.value })}
                  required
                />
              </div>
            </div>
            <div>
              <Label htmlFor="saleCustomer">Customer Name</Label>
              <Input
                id="saleCustomer"
                value={saleForm.customer}
                onChange={(e) => setSaleForm({ ...saleForm, customer: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="salePaymentMethod">Payment Method *</Label>
              <Select
                value={saleForm.payment_method}
                onValueChange={(value) => setSaleForm({ ...saleForm, payment_method: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="online">Online Payment</SelectItem>
                  <SelectItem value="check">Check</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end space-x-4">
              <Button type="button" variant="outline" onClick={() => setShowAddSale(false)}>
                Cancel
              </Button>
              <Button type="submit">Record Sale</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Equipment Modal */}
      <Dialog open={showAddEquipment} onOpenChange={setShowAddEquipment}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add New Equipment</DialogTitle>
            <DialogDescription>Add equipment to your farm inventory</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddEquipment} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="equipmentName">Equipment Name *</Label>
                <Input
                  id="equipmentName"
                  value={equipmentForm.name}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="equipmentType">Type *</Label>
                <Select
                  value={equipmentForm.type}
                  onValueChange={(value) => setEquipmentForm({ ...equipmentForm, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tractor">Tractor</SelectItem>
                    <SelectItem value="irrigation">Irrigation Equipment</SelectItem>
                    <SelectItem value="harvesting">Harvesting Equipment</SelectItem>
                    <SelectItem value="spraying">Spraying Equipment</SelectItem>
                    <SelectItem value="tillage">Tillage Equipment</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="equipmentModel">Model</Label>
                <Input
                  id="equipmentModel"
                  value={equipmentForm.model}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, model: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="equipmentLocation">Location</Label>
                <Input
                  id="equipmentLocation"
                  value={equipmentForm.location}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, location: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="equipmentPurchaseDate">Purchase Date</Label>
                <Input
                  id="equipmentPurchaseDate"
                  type="date"
                  value={equipmentForm.purchase_date}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, purchase_date: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="equipmentPurchaseValue">Purchase Value (Rs.)</Label>
                <Input
                  id="equipmentPurchaseValue"
                  type="number"
                  step="0.01"
                  value={equipmentForm.purchase_value}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, purchase_value: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="equipmentNotes">Notes</Label>
                <Textarea
                  id="equipmentNotes"
                  rows={3}
                  value={equipmentForm.notes}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, notes: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end space-x-4">
              <Button type="button" variant="outline" onClick={() => setShowAddEquipment(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Equipment</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Charts Modal */}
      <Dialog open={showCharts} onOpenChange={setShowCharts}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Farm Analytics Charts</DialogTitle>
            <DialogDescription>Visual analytics for your farm performance</DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Crop Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-48 flex items-center justify-center bg-gray-50 rounded">
                    <p className="text-gray-500">Chart would be displayed here</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Monthly Sales</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-48 flex items-center justify-center bg-gray-50 rounded">
                    <p className="text-gray-500">Chart would be displayed here</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Land Utilization</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 flex items-center justify-center bg-gray-50 rounded">
                  <p className="text-gray-500">Land utilization chart would be displayed here</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-end">
            <Button onClick={() => setShowCharts(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Harvest Modal */}
      <Dialog open={showAddHarvest} onOpenChange={setShowAddHarvest}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-center mb-4">
              <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                <Package className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <DialogTitle className="text-center">🌾 Record New Harvest</DialogTitle>
            <DialogDescription className="text-center">
              Record your harvest details for tracking and analysis
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddHarvest} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="harvestCrop">Select Crop *</Label>
                <Select
                  value={harvestForm.crop_id || ""}
                  onValueChange={(value) => {
                    console.log('Crop selected:', value)
                    setHarvestForm({ ...harvestForm, crop_id: value })
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose crop to harvest" />
                  </SelectTrigger>
                  <SelectContent>
                    {crops.length === 0 ? (
                      <SelectItem value="" disabled>No crops available. Please add crops first.</SelectItem>
                    ) : (
                      crops.map((crop) => (
                        <SelectItem key={crop.id} value={crop.id.toString()}>
                          {crop.name} {crop.variety ? `(${crop.variety})` : ""}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="harvestDate">Harvest Date *</Label>
                <Input
                  id="harvestDate"
                  type="date"
                  value={harvestForm.harvest_date}
                  onChange={(e) => setHarvestForm({ ...harvestForm, harvest_date: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="harvestQuantity">Harvest Quantity *</Label>
                <Input
                  id="harvestQuantity"
                  type="number"
                  step="0.1"
                  placeholder="Enter quantity"
                  value={harvestForm.quantity}
                  onChange={(e) => setHarvestForm({ ...harvestForm, quantity: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="harvestUnit">Unit *</Label>
                <Select
                  value={harvestForm.unit}
                  onValueChange={(value) => setHarvestForm({ ...harvestForm, unit: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kg">Kilograms (kg)</SelectItem>
                    <SelectItem value="tons">Tons</SelectItem>
                    <SelectItem value="bags">Bags</SelectItem>
                    <SelectItem value="bushels">Bushels</SelectItem>
                    <SelectItem value="pounds">Pounds (lbs)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="harvestLand">Land/Field *</Label>
                <Select
                  value={harvestForm.land_id || ""}
                  onValueChange={(value) => {
                    console.log('Land selected:', value)
                    setHarvestForm({ ...harvestForm, land_id: value })
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select land parcel" />
                  </SelectTrigger>
                  <SelectContent>
                    {lands.length === 0 ? (
                      <SelectItem value="" disabled>No land parcels available. Please add land first.</SelectItem>
                    ) : (
                      lands.map((land) => (
                        <SelectItem key={land.id} value={land.id.toString()}>
                          {land.name} ({land.size} acres)
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="harvestQuality">Quality Grade *</Label>
                <Select
                  value={harvestForm.quality_grade}
                  onValueChange={(value) => setHarvestForm({ ...harvestForm, quality_grade: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">Grade A (Premium)</SelectItem>
                    <SelectItem value="B">Grade B (Standard)</SelectItem>
                    <SelectItem value="C">Grade C (Basic)</SelectItem>
                    <SelectItem value="Organic">Organic Certified</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="harvestNotes">Notes (Optional)</Label>
                <Textarea
                  id="harvestNotes"
                  rows={3}
                  placeholder="Add any additional notes about this harvest..."
                  value={harvestForm.notes}
                  onChange={(e) => setHarvestForm({ ...harvestForm, notes: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end space-x-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setHarvestForm({
                    crop_id: "",
                    harvest_date: "",
                    quantity: "",
                    unit: "kg",
                    land_id: "",
                    quality_grade: "A",
                    notes: "",
                  })
                }}
              >
                🔄 Reset
              </Button>
              <Button type="button" variant="outline" onClick={() => setShowAddHarvest(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-green-600 hover:bg-green-700">
                ✅ Save Harvest
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Product Modal */}
      <Dialog open={showAddProduct} onOpenChange={setShowAddProduct}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-center mb-4">
              <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
                <Package className="h-6 w-6 text-purple-600" />
              </div>
            </div>
            <DialogTitle className="text-center">📦 Add New Product</DialogTitle>
            <DialogDescription className="text-center">
              Add a product to sell in the marketplace. You can link it to an existing harvest.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddProduct} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Product Name */}
              <div className="md:col-span-2">
                <Label htmlFor="productName">Product Name *</Label>
                <Input
                  id="productName"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  placeholder="e.g., Organic Carrots, Fresh Rice"
                  required
                />
              </div>

              {/* Harvest Suggestion */}
              <div className="md:col-span-2">
                <Label htmlFor="productHarvest">Link to Harvest (Optional)</Label>
                <Select
                  value={productForm.harvest_id || ""}
                  onValueChange={(value) => setProductForm({ ...productForm, harvest_id: value === "none" ? "" : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a harvest to link (saves from harvest)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Harvest Linked</SelectItem>
                    {harvests.length === 0 ? (
                      <SelectItem value="" disabled>No harvests available. Record a harvest first.</SelectItem>
                    ) : (
                      harvests.map((harvest) => (
                        <SelectItem key={harvest.id} value={harvest.id.toString()}>
                          {harvest.crop_name} - {harvest.harvest_date} ({harvest.quantity} {harvest.unit})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500 mt-1">
                  Linking to a harvest will automatically save product details from that harvest.
                </p>
              </div>

              {/* Product Photo Upload */}
              <div className="md:col-span-2">
                <Label htmlFor="productImage">Product Photo</Label>
                <div className="mt-1 flex items-center space-x-4">
                  <label className="cursor-pointer inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                    <ImageIcon className="h-4 w-4 mr-2" />
                    Choose Photo
                    <input
                      type="file"
                      id="productImage"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          // Create a local URL for preview
                          const imageUrl = URL.createObjectURL(file)
                          setProductForm({ ...productForm, image_file: file, image_url: imageUrl })
                        }
                      }}
                    />
                  </label>
                  {productForm.image_url && (
                    <img 
                      src={productForm.image_url} 
                      alt="Product preview" 
                      className="h-16 w-16 object-cover rounded-lg border"
                    />
                  )}
                </div>
              </div>

              {/* Quantity and Unit */}
              <div>
                <Label htmlFor="productQuantity">Quantity *</Label>
                <Input
                  id="productQuantity"
                  type="number"
                  step="0.1"
                  placeholder="Enter quantity"
                  value={productForm.quantity}
                  onChange={(e) => setProductForm({ ...productForm, quantity: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="productUnit">Unit *</Label>
                <Select
                  value={productForm.unit}
                  onValueChange={(value) => setProductForm({ ...productForm, unit: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kg">Kilograms (kg)</SelectItem>
                    <SelectItem value="tons">Tons</SelectItem>
                    <SelectItem value="bags">Bags</SelectItem>
                    <SelectItem value="bushels">Bushels</SelectItem>
                    <SelectItem value="pounds">Pounds (lbs)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Price per Unit */}
              <div>
                <Label htmlFor="productUnitPrice">Price per Unit (Rs.) *</Label>
                <Input
                  id="productUnitPrice"
                  type="number"
                  step="0.01"
                  placeholder="Enter price per unit"
                  value={productForm.unit_price}
                  onChange={(e) => setProductForm({ ...productForm, unit_price: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="productQuality">Quality Grade</Label>
                <Select
                  value={productForm.quality_grade}
                  onValueChange={(value) => setProductForm({ ...productForm, quality_grade: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">Grade A (Premium)</SelectItem>
                    <SelectItem value="B">Grade B (Standard)</SelectItem>
                    <SelectItem value="C">Grade C (Basic)</SelectItem>
                    <SelectItem value="Organic">Organic Certified</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Description */}
              <div className="md:col-span-2">
                <Label htmlFor="productDescription">Description</Label>
                <Textarea
                  id="productDescription"
                  rows={3}
                  placeholder="Describe your product (origin, special features, etc.)"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                />
              </div>
            </div>

            {/* Price Preview */}
            {productForm.quantity && productForm.unit_price && (
              <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-green-800">Estimated Total Value:</span>
                  <span className="text-lg font-bold text-green-700">
                    Rs. {(parseFloat(productForm.quantity || '0') * parseFloat(productForm.unit_price || '0')).toLocaleString()}
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-end space-x-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setProductForm({
                    name: "",
                    harvest_id: "",
                    quantity: "",
                    unit: "kg",
                    unit_price: "",
                    quality_grade: "A",
                    description: "",
                    image_url: "",
                    image_file: null,
                  })
                }}
              >
                🔄 Reset
              </Button>
              <Button type="button" variant="outline" onClick={() => setShowAddProduct(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-purple-600 hover:bg-purple-700">
                ✅ Add Product
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Toaster />
    </div>
  )
}
