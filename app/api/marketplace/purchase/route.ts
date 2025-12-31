import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/database'

interface PurchaseRequest {
  customer: {
    id: string
    name: string
    phone: string
    email?: string
  }
  items: Array<{
    productId: string
    productName: string
    farmerId: string
    farmerName: string
    quantity: number
    unitPrice: number
    totalPrice: number
  }>
  totalAmount: number
  paymentMethod: string
  deliveryAddress?: string
  specialInstructions?: string
}

export async function POST(request: NextRequest) {
  try {
    const purchaseData: PurchaseRequest = await request.json()

    // Validate required fields
    if (!purchaseData.customer?.id || !purchaseData.items?.length || !purchaseData.totalAmount) {
      return NextResponse.json(
        { error: 'Missing required purchase data' },
        { status: 400 }
      )
    }

    const purchaseId = crypto.randomUUID()
    const saleRecords: any[] = []

    // Create sale records for each farmer involved
    for (const item of purchaseData.items) {
      const saleId = crypto.randomUUID()
      
      // Calculate commission (5%)
      const commissionRate = 0.05
      const commission = item.totalPrice * commissionRate
      const netAmount = item.totalPrice - commission

      // Create sales transaction record in database
      const salesSql = `
        INSERT INTO sales_transactions (
          id, product_id, farmer_id, customer_id, order_number, transaction_date,
          quantity, unit_price_lkr, total_amount_lkr, commission_lkr, net_amount_lkr,
          payment_status, payment_method, order_status, delivery_method,
          delivery_address, delivery_date, invoice_number, transaction_fee_lkr,
          transport_cost_lkr, packaging_cost_lkr, quality_rating, customer_feedback,
          profit_lkr, expenses_lkr, net_profit_lkr, season, notes, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, 'paid', ?, 'confirmed', 'pickup',
          ?, NULL, CONCAT('INV-', ?), 0, 0, 0, 5, 'Good quality product', ?, 0, ?, 'Yala 2024', ?, NOW(), NOW()
        )
      `

      const salesParams = [
        saleId,
        item.productId,
        item.farmerId,
        purchaseData.customer.id,
        purchaseId,
        item.quantity,
        item.unitPrice,
        item.totalPrice,
        commission,
        netAmount,
        purchaseData.paymentMethod,
        purchaseData.deliveryAddress,
        purchaseId,
        netAmount,
        netAmount,
        purchaseData.specialInstructions || ''
      ]

      await query(salesSql, salesParams)

      // Update product stock
      const updateStockSql = `
        UPDATE products 
        SET stock_quantity = stock_quantity - ?, 
            sales_count = sales_count + 1,
            total_revenue_lkr = total_revenue_lkr + ?,
            in_stock = CASE WHEN stock_quantity - ? <= 0 THEN FALSE ELSE in_stock END,
            updated_at = NOW()
        WHERE id = ?
      `
      
      await query(updateStockSql, [item.quantity, item.totalPrice, item.quantity, item.productId])

      // Create notification for farmer
      const notificationSql = `
        INSERT INTO notifications (
          id, user_id, title, message, type, category, priority, 
          action_url, action_text, is_read, is_archived, read_at, 
          expires_at, metadata, created_at
        ) VALUES (
          ?, ?, ?, ?, 'success', 'order', 'high', 
          '/farmer/sales', 'View Sale', FALSE, FALSE, NULL, 
          DATE_ADD(NOW(), INTERVAL 7 DAY), ?, NOW()
        )
      `

      const notificationParams = [
        crypto.randomUUID(),
        item.farmerId,
        'New Sale Notification',
        `${purchaseData.customer.name} purchased ${item.quantity}kg of ${item.productName} for Rs. ${item.totalPrice}.`,
        JSON.stringify({
          purchaseId,
          saleId,
          customerName: purchaseData.customer.name,
          customerPhone: purchaseData.customer.phone,
          productName: item.productName,
          quantity: item.quantity,
          totalPrice: item.totalPrice
        })
      ]

      await query(notificationSql, notificationParams)

      // Get the created sale record
      const createdSale = await query(
        'SELECT * FROM sales_transactions WHERE id = ?',
        [saleId]
      ) as any[]

      if (createdSale && createdSale.length > 0) {
        saleRecords.push(createdSale[0])
      }
    }

    return NextResponse.json({
      success: true,
      purchaseId,
      message: 'Purchase completed successfully',
      data: {
        salesRecords: saleRecords,
        notificationsSent: purchaseData.items.length
      }
    })

  } catch (error: any) {
    console.error('Purchase processing error:', error)
    return NextResponse.json(
      { error: 'Failed to process purchase', details: error.message },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const farmerId = searchParams.get('farmerId')
    const customerId = searchParams.get('customerId')

    // Build query to fetch sales records from database
    let sql = `
      SELECT 
        st.*,
        u.full_name as farmerName,
        u.phone as farmerPhone,
        p.product_name as productName,
        cu.full_name as customerName,
        cu.phone as customerPhone
      FROM sales_transactions st
      JOIN users u ON st.farmer_id = u.id
      JOIN products p ON st.product_id = p.id
      LEFT JOIN users cu ON st.customer_id = cu.id
      WHERE 1=1
    `
    
    const params: any[] = []

    if (farmerId) {
      sql += ' AND st.farmer_id = ?'
      params.push(farmerId)
    }

    if (customerId) {
      sql += ' AND st.customer_id = ?'
      params.push(customerId)
    }

    sql += ' ORDER BY st.transaction_date DESC'

    const salesRecords = await query(sql, params) as any[]

    return NextResponse.json({
      success: true,
      data: salesRecords || []
    })

  } catch (error: any) {
    console.error('Error fetching sales records:', error)
    return NextResponse.json(
      { error: 'Failed to fetch sales records', details: error.message },
      { status: 500 }
    )
  }
}