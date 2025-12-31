// Database connection utilities for HAMS
import * as mysql from 'mysql2';
const bcrypt = require('bcryptjs');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hams_agricultural_system',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
};

// Create connection pool with promise support
export const pool = mysql.createPool(dbConfig);

// Generate UUID for user IDs
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Add pool event handlers for better connection monitoring
pool.on('connection', (connection) => {
  console.log('New database connection established');
});

pool.on('error', (err) => {
  console.error('Database pool error:', err);
  if (err.code === 'PROTOCOL_CONNECTION_LOST') {
    console.warn('Database connection lost. Attempting to reconnect...');
  }
});

pool.on('enqueue', () => {
  console.log('Waiting for available database connection');
});

// Database query helper with improved error handling
export async function query(sql: string, params: any[] = []) {
  try {
    // Handle mysql2 promise pool correctly - use promise version
    const promise = pool.promise();
    const result = await promise.execute(sql, params) as unknown as [any, any];
    
    // Ensure we have valid result structure
    if (!result || !Array.isArray(result) || result.length < 2) {
      console.warn('Query returned invalid result structure:', sql);
      return null;
    }
    
    const rows = result[0];
    
    // Handle case where rows might not be an array (single row results)
    if (rows === null || rows === undefined) {
      return null;
    }
    
    return rows;
  } catch (error: any) {
    console.error('Database query error:', error);
    
    // If database connection fails, return null instead of throwing
    if (error?.code === 'PROTOCOL_CONNECTION_LOST' ||
        error?.code === 'ER_ACCESS_DENIED_ERROR' ||
        error?.code === 'ECONNREFUSED' ||
        error?.code === 'PROTOCOL_CONNECTION_LOST' ||
        error?.message?.includes('Connection lost') ||
        error?.message?.includes('cb is not a function')) {
      console.warn('Database connection failed. Application will continue with limited functionality.');
      return null;
    }
    
    // Re-throw other errors for proper handling
    throw error;
  }
}

// Test database connection
export async function testConnection(): Promise<boolean> {
  try {
    const result = await query('SELECT 1 as test');
    return result !== null;
  } catch (error: any) {
    console.error('Database connection test failed:', error);
    return false;
  }
}

// User management functions
export interface User {
  id: string;
  full_name: string;
  phone: string;
  password_hash: string;
  role: 'farmer' | 'customer' | 'admin';
  farmer_id?: string;
  customer_id?: string;
  grama_sewa_division_id?: number;
  is_active: boolean;
  is_verified: boolean;
  phone_verified: boolean;
  email_verified: boolean;
  last_login_at?: Date;
  login_count: number;
  failed_login_attempts: number;
  account_locked_until?: Date;
  created_at: Date;
  updated_at: Date;
}

// Get user by phone
export async function getUserByPhone(phone: string): Promise<User | null> {
  const users = await query(
    'SELECT * FROM users WHERE phone = ? AND is_active = TRUE',
    [phone]
  ) as User[];
  
  return users && users.length > 0 ? users[0] : null;
}

// Get user by ID
export async function getUserById(id: string): Promise<User | null> {
  const users = await query(
    'SELECT * FROM users WHERE id = ?',
    [id]
  ) as User[];
  
  return users && users.length > 0 ? users[0] : null;
}

// Get user by farmer_id
export async function getUserByFarmerId(farmerId: string): Promise<User | null> {
  const users = await query(
    'SELECT * FROM users WHERE farmer_id = ?',
    [farmerId]
  ) as User[];
  
  return users && users.length > 0 ? users[0] : null;
}

// Get user by customer_id
export async function getUserByCustomerId(customerId: string): Promise<User | null> {
  const users = await query(
    'SELECT * FROM users WHERE customer_id = ?',
    [customerId]
  ) as User[];
  
  return users && users.length > 0 ? users[0] : null;
}

// Create new user (with auto-generated ID)
export async function createUser(userData: {
  full_name: string;
  phone: string;
  password_hash: string;
  role: 'farmer' | 'customer' | 'admin';
  grama_sewa_division_id?: number;
}): Promise<User | null> {
  const { full_name, phone, password_hash, role, grama_sewa_division_id } = userData;
  
  try {
    // Generate and assign role-specific ID if needed
    let roleSpecificId = null;
    
    if (role === 'farmer') {
      // Get next farmer ID
      const nextFarmerId = await getNextFarmerId();
      roleSpecificId = nextFarmerId;
      
      // Update the counter
      await query(
        'UPDATE id_counters SET current_counter = current_counter + 1 WHERE id_type = "farmer"'
      );
    } else if (role === 'customer') {
      // Get next customer ID
      const nextCustomerId = await getNextCustomerId();
      roleSpecificId = nextCustomerId;
      
      // Update the counter
      await query(
        'UPDATE id_counters SET current_counter = current_counter + 1 WHERE id_type = "customer"'
      );
    }
    
    // Build the INSERT query dynamically based on role
    let sql = 'INSERT INTO users (id, full_name, phone, password_hash, role';
    let params: any[] = [generateUUID(), full_name, phone, password_hash, role];
    let roleSpecificParams: any[] = [];
    
    if (role === 'farmer' && roleSpecificId) {
      sql += ', farmer_id';
      roleSpecificParams.push(roleSpecificId);
    } else if (role === 'customer' && roleSpecificId) {
      sql += ', customer_id';
      roleSpecificParams.push(roleSpecificId);
    }
    
    sql += ', grama_sewa_division_id, is_active, is_verified, phone_verified) VALUES (?, ?, ?, ?, ?';
    
    // Add role-specific parameter placeholder if needed
    if (roleSpecificParams.length > 0) {
      sql += ', ?';
    }
    
    sql += ', ?, TRUE, TRUE, TRUE)';
    
    // Combine all parameters: base params + role-specific params + other params
    const allParams = [...params, ...roleSpecificParams, grama_sewa_division_id || null];
    
    console.log('Creating user with SQL:', sql);
    console.log('Parameters:', allParams);
    
    const result = await query(sql, allParams);
    
    if (!result) {
      console.error('Query execution failed, result was null');
      return null;
    }
    
    // Get the created user with auto-generated ID
    const createdUser = await query(
      'SELECT * FROM users WHERE phone = ?',
      [phone]
    ) as User[];
    
    if (!createdUser || createdUser.length === 0) {
      console.error('User not found after creation');
      return null;
    }
    
    return createdUser[0];
  } catch (error: any) {
    console.error('Error creating user:', error);
    return null;
  }
}

// Update user
export async function updateUser(id: string, updates: Partial<User>): Promise<boolean> {
  try {
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    
    if (fields.length === 0) return true;
    
    const setClause = fields.map(field => `${field} = ?`).join(', ');
    const sql = `UPDATE users SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
    
    const result = await query(sql, [...values, id]);
    return result !== null;
  } catch (error: any) {
    console.error('Error updating user:', error);
    return false;
  }
}

// Delete user (soft delete)
export async function deleteUser(id: string): Promise<boolean> {
  try {
    const result = await query(
      'UPDATE users SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );
    return result !== null;
  } catch (error: any) {
    console.error('Error deleting user:', error);
    return false;
  }
}

// Get all users (for admin)
export async function getAllUsers(role?: string): Promise<User[]> {
  try {
    let sql = 'SELECT * FROM users WHERE is_active = TRUE';
    const params: any[] = [];
    
    if (role) {
      sql += ' AND role = ?';
      params.push(role);
    }
    
    sql += ' ORDER BY created_at DESC';
    
    const users = await query(sql, params) as User[];
    return users || [];
  } catch (error: any) {
    console.error('Error fetching users:', error);
    return [];
  }
}

// Check if phone number is unique
export async function isPhoneUnique(phone: string, excludeUserId?: string): Promise<boolean> {
  try {
    let sql = 'SELECT COUNT(*) as count FROM users WHERE phone = ?';
    const params = [phone];
    
    if (excludeUserId) {
      sql += ' AND id != ?';
      params.push(excludeUserId);
    }
    
    const result = await query(sql, params) as any[];
    return result && result.length > 0 ? result[0].count === 0 : false;
  } catch (error: any) {
    console.error('Error checking phone uniqueness:', error);
    return false;
  }
}

// Get admin count
export async function getAdminCount(): Promise<number> {
  try {
    const result = await query(
      'SELECT COUNT(*) as count FROM users WHERE role = "admin" AND is_active = TRUE'
    ) as any[];
    
    return result && result.length > 0 ? result[0].count : 0;
  } catch (error: any) {
    console.error('Error getting admin count:', error);
    return 0;
  }
}

// Validate Sri Lankan phone number
export function validatePhoneNumber(phone: string): boolean {
  const phoneRegex = /^(\+94|0)[1-9][0-9]{8}$/;
  return phoneRegex.test(phone.replace(/\s/g, ''));
}

// Hash password using bcrypt
export async function hashPassword(password: string): Promise<string> {
  const bcryptjs = require('bcryptjs');
  return bcryptjs.hash(password, 10);
}

// Compare password
export async function comparePassword(password: string, hashedPassword: string): Promise<boolean> {
  const bcryptjs = require('bcryptjs');
  return bcryptjs.compare(password, hashedPassword);
}

// Get Grama Sewa Divisions (restricted to GSD 001-131)
export async function getGramaSewaDivisions() {
  try {
    const divisions = await query(
      'SELECT id, division_number, division_name, district, province FROM grama_sewa_divisions WHERE status = "active" AND division_number BETWEEN 1 AND 131 ORDER BY division_number'
    );
    return divisions || [];
  } catch (error: any) {
    console.error('Error fetching Grama Sewa Divisions:', error);
    return [];
  }
}

// Get next available farmer ID (for display purposes)
export async function getNextFarmerId(): Promise<string> {
  try {
    const result = await query('SELECT current_counter + 1 as next_id FROM id_counters WHERE id_type = "farmer"') as any[];
    const nextId = result && result.length > 0 ? result[0].next_id || 1 : 1;
    return `F${nextId}`;
  } catch (error: any) {
    console.error('Error getting next farmer ID:', error);
    return 'F1';
  }
}

// Get next available customer ID (for display purposes)
export async function getNextCustomerId(): Promise<string> {
  try {
    const result = await query('SELECT current_counter + 1 as next_id FROM id_counters WHERE id_type = "customer"') as any[];
    const nextId = result && result.length > 0 ? result[0].next_id || 1 : 1;
    return `C${nextId}`;
  } catch (error: any) {
    console.error('Error getting next customer ID:', error);
    return 'C1';
  }
}

// Report data query functions
export async function getCropsReportData(gsd?: string, dateFrom?: string, dateTo?: string) {
  try {
    let sql = `
      SELECT 
        u.full_name as farmerName,
        u.farmer_id,
        gsd.division_number as gsd,
        gsd.division_name as location,
        c.crop_name,
        c.variety,
        c.planted_area as plantedArea,
        c.planting_date as plantingDate,
        c.expected_harvest as expectedHarvest,
        c.current_stage as currentStage,
        c.irrigation_method as irrigationMethod,
        c.organic_certified as organicCertified,
        c.seed_variety as seedVariety,
        c.fertilizer_type as fertilizer,
        c.estimated_yield as estimatedYield,
        c.current_growth as currentGrowth,
        c.health_status as healthStatus,
        c.pest_issues as pestIssues,
        c.weather_impact as weatherImpact,
        c.market_price as marketPrice,
        c.total_plants as totalPlants,
        c.survival_rate as survivalRate,
        c.labor_costs as laborCosts,
        c.input_costs as inputCosts,
        c.status
      FROM crops c
      JOIN users u ON c.farmer_id = u.id
      JOIN grama_sewa_divisions gsd ON u.grama_sewa_division_id = gsd.id
      WHERE u.is_active = TRUE
    `;
    
    const params: any[] = [];
    
    if (gsd) {
      sql += ' AND gsd.division_number = ?';
      params.push(parseInt(gsd));
    }
    
    if (dateFrom) {
      sql += ' AND c.planting_date >= ?';
      params.push(dateFrom);
    }
    
    if (dateTo) {
      sql += ' AND c.planting_date <= ?';
      params.push(dateTo);
    }
    
    sql += ' ORDER BY c.created_at DESC';
    
    const data = await query(sql, params);
    return data || [];
  } catch (error: any) {
    console.error('Error fetching crops report data:', error);
    return [];
  }
}

export async function getUsersReportData(role?: string, gsd?: string, status?: string) {
  try {
    let sql = `
      SELECT 
        u.id,
        u.full_name as fullName,
        u.phone,
        u.email,
        u.role,
        gsd.division_number as gsd,
        gsd.division_name as location,
        u.address,
        u.date_joined,
        u.last_login_at as lastLogin,
        u.is_active as accountStatus,
        u.is_verified as verificationStatus,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM crops c WHERE c.farmer_id = u.id
          )
          ELSE 0
        END as cropsPlanted,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COALESCE(SUM(c.planted_area), 0) FROM crops c WHERE c.farmer_id = u.id
          )
          ELSE 0
        END as totalLandArea,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM sales s WHERE s.farmer_id = u.id
          )
          ELSE (
            SELECT COUNT(*) FROM purchases p WHERE p.customer_id = u.id
          )
        END as totalSales,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COALESCE(SUM(s.total_amount), 0) FROM sales s WHERE s.farmer_id = u.id
          )
          ELSE (
            SELECT COALESCE(SUM(p.total_amount), 0) FROM purchases p WHERE p.customer_id = u.id
          )
        END as totalRevenue,
        COALESCE(u.rating, 0) as rating,
        COALESCE(u.review_count, 0) as reviews,
        u.subscription_plan,
        COALESCE(u.notification_count, 0) as notifications,
        COALESCE(u.unread_message_count, 0) as unreadMessages,
        u.transaction_count as transactions,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM marketplace_products mp WHERE mp.farmer_id = u.id
          )
          ELSE 0
        END as marketTransactions,
        COALESCE(u.organic_certified, FALSE) as organicCertified,
        COALESCE(u.cooperative_member, FALSE) as cooperativeMember,
        COALESCE(u.training_program_count, 0) as trainingPrograms,
        u.device_type as deviceType,
        u.last_activity as lastActivity,
        u.created_at as createdAt,
        u.updated_at as updatedAt
      FROM users u
      LEFT JOIN grama_sewa_divisions gsd ON u.grama_sewa_division_id = gsd.id
      WHERE u.is_active = TRUE
    `;
    
    const params: any[] = [];
    
    if (role && role !== 'all') {
      sql += ' AND u.role = ?';
      params.push(role);
    }
    
    if (gsd) {
      sql += ' AND gsd.division_number = ?';
      params.push(parseInt(gsd));
    }
    
    if (status && status !== 'all') {
      sql += ' AND u.is_active = ?';
      params.push(status === 'active');
    }
    
    sql += ' ORDER BY u.created_at DESC';
    
    const data = await query(sql, params);
    return data || [];
  } catch (error: any) {
    console.error('Error fetching users report data:', error);
    return [];
  }
}

export async function getHarvestReportData(gsd?: string, month?: string, crop?: string) {
  try {
    let sql = `
      SELECT 
        h.id,
        u.full_name as farmerName,
        u.farmer_id,
        gsd.division_number as gsd,
        gsd.division_name as location,
        h.crop_name as cropName,
        h.variety,
        h.harvest_date as harvestDate,
        h.harvest_period as harvestPeriod,
        h.area_harvested as areaHarvested,
        h.total_yield as totalYield,
        h.yield_per_hectare as yieldPerHectare,
        h.quality,
        h.organic_certified as organicCertified,
        h.moisture_content as moistureContent,
        h.impurities,
        h.market_price as marketPrice,
        h.estimated_value as estimatedValue,
        h.actual_revenue as actualRevenue,
        h.storage_used as storageUsed,
        h.storage_loss as storageLoss,
        h.transportation_cost as transportationCost,
        h.labor_cost as laborCost,
        h.total_costs as totalCosts,
        h.net_profit as netProfit,
        h.sold_to as soldTo,
        h.payment_status as paymentStatus,
        h.customer_feedback as customerFeedback,
        h.harvest_method as harvestMethod,
        h.weather,
        h.challenges,
        h.notes,
        h.status
      FROM harvests h
      JOIN users u ON h.farmer_id = u.id
      LEFT JOIN grama_sewa_divisions gsd ON u.grama_sewa_division_id = gsd.id
      WHERE u.is_active = TRUE
    `;
    
    const params: any[] = [];
    
    if (gsd) {
      sql += ' AND gsd.division_number = ?';
      params.push(parseInt(gsd));
    }
    
    if (month) {
      sql += ' AND LOWER(h.harvest_period) LIKE ?';
      params.push(`%${month.toLowerCase()}%`);
    }
    
    if (crop) {
      sql += ' AND LOWER(h.crop_name) LIKE ?';
      params.push(`%${crop.toLowerCase()}%`);
    }
    
    sql += ' ORDER BY h.harvest_date DESC';
    
    const data = await query(sql, params);
    return data || [];
  } catch (error: any) {
    console.error('Error fetching harvest report data:', error);
    return [];
  }
}

export async function getLandsReportData(gsd?: string, farmer?: string) {
  try {
    let sql = `
      SELECT 
        l.id,
        u.full_name as farmerName,
        u.farmer_id,
        gsd.division_number as gsd,
        gsd.division_name as location,
        l.land_title as landTitle,
        l.land_type as landType,
        l.total_area as totalArea,
        l.cultivated_area as cultivatedArea,
        l.uncultivated_area as uncultivatedArea,
        l.land_classification as landClassification,
        l.soil_type as soilType,
        l.ownership_type as ownershipType,
        l.registration_number as registrationNumber,
        l.irrigation_source as irrigationSource,
        l.water_access as waterAccess,
        l.topography,
        l.soil_ph as soilPH,
        l.soil_quality as soilQuality,
        l.drainage,
        l.accessibility,
        l.nearby_facilities as nearbyFacilities,
        l.land_value as landValue,
        l.annual_tax as annualTax,
        l.encumbrances,
        l.disputes,
        l.usage,
        l.crop_rotation as cropRotation,
        l.last_soil_test as lastSoilTest,
        l.improvements,
        l.status,
        l.created_at as createdAt
      FROM lands l
      JOIN users u ON l.farmer_id = u.id
      LEFT JOIN grama_sewa_divisions gsd ON u.grama_sewa_division_id = gsd.id
      WHERE u.is_active = TRUE
    `;
    
    const params: any[] = [];
    
    if (gsd) {
      sql += ' AND gsd.division_number = ?';
      params.push(parseInt(gsd));
    }
    
    if (farmer) {
      sql += ' AND LOWER(u.full_name) LIKE ?';
      params.push(`%${farmer.toLowerCase()}%`);
    }
    
    sql += ' ORDER BY l.created_at DESC';
    
    const data = await query(sql, params);
    return data || [];
  } catch (error: any) {
    console.error('Error fetching lands report data:', error);
    return [];
  }
}

export async function getEquipmentReportData(gsd?: string, category?: string, status?: string) {
  try {
    let sql = `
      SELECT 
        e.id,
        u.full_name as farmerName,
        u.farmer_id,
        gsd.division_number as gsd,
        gsd.division_name as location,
        e.equipment_name as equipmentName,
        e.category,
        e.type,
        e.brand,
        e.model,
        e.purchase_date as purchaseDate,
        e.purchase_price as purchasePrice,
        e.current_value as currentValue,
        e.condition,
        e.status,
        e.usage_hours as usageHours,
        e.maintenance_schedule as maintenanceSchedule,
        e.last_maintenance as lastMaintenance,
        e.next_maintenance as nextMaintenance,
        e.warranty,
        e.insurance,
        e.efficiency,
        e.fuel_type as fuelType,
        e.capacity,
        e.weight,
        e.dimensions,
        e.accessories,
        e.storage_location as storageLocation,
        e.shared_with_others as sharedWithOthers,
        e.loan_status as loanStatus,
        e.replacement_needed as replacementNeeded,
        e.issues,
        e.repairs,
        e.repair_cost as repairCost,
        e.expected_lifespan as expectedLifespan,
        e.energy_consumption as energyConsumption,
        e.notes
      FROM equipment e
      JOIN users u ON e.farmer_id = u.id
      LEFT JOIN grama_sewa_divisions gsd ON u.grama_sewa_division_id = gsd.id
      WHERE u.is_active = TRUE
    `;
    
    const params: any[] = [];
    
    if (gsd) {
      sql += ' AND gsd.division_number = ?';
      params.push(parseInt(gsd));
    }
    
    if (category) {
      sql += ' AND LOWER(e.category) LIKE ?';
      params.push(`%${category.toLowerCase()}%`);
    }
    
    if (status) {
      sql += ' AND e.status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY e.created_at DESC';
    
    const data = await query(sql, params);
    return data || [];
  } catch (error: any) {
    console.error('Error fetching equipment report data:', error);
    return [];
  }
}

export async function getMarketplaceReportData(category?: string, gsd?: string, status?: string) {
  try {
    let sql = `
      SELECT 
        mp.id,
        mp.product_name as productName,
        u.full_name as farmerName,
        u.farmer_id,
        u.phone as farmerPhone,
        u.email as farmerEmail,
        gsd.division_number as gsd,
        gsd.division_name as location,
        pc.name as category,
        mp.quality,
        mp.price,
        mp.currency,
        mp.unit,
        mp.stock_available as stockAvailable,
        mp.stock_unit as stockUnit,
        mp.stock_status as stockStatus,
        mp.total_stock_value as totalStockValue,
        mp.featured_product as featuredProduct,
        mp.organic_certified as organicCertified,
        mp.description,
        mp.minimum_order as minimumOrder,
        mp.maximum_order as maximumOrder,
        mp.shipping_options as shippingOptions,
        mp.delivery_charge as deliveryCharge,
        mp.delivery_time as deliveryTime,
        mp.farmer_rating as farmerRating,
        mp.review_count as reviewCount,
        mp.total_sales as totalSales,
        mp.total_revenue as totalRevenue,
        mp.views,
        mp.inquiries,
        mp.conversion_rate as conversionRate,
        mp.last_restocked as lastRestocked,
        mp.expiry_date as expiryDate,
        mp.storage_method as storageMethod,
        mp.certifications,
        mp.tags,
        mp.created_at as createdAt,
        mp.updated_at as updatedAt,
        mp.status,
        mp.is_available as isAvailable
      FROM marketplace_products mp
      JOIN users u ON mp.farmer_id = u.id
      LEFT JOIN product_categories pc ON mp.category_id = pc.id
      LEFT JOIN grama_sewa_divisions gsd ON u.grama_sewa_division_id = gsd.id
      WHERE u.is_active = TRUE
    `;
    
    const params: any[] = [];
    
    if (category) {
      sql += ' AND LOWER(pc.name) LIKE ?';
      params.push(`%${category.toLowerCase()}%`);
    }
    
    if (gsd) {
      sql += ' AND gsd.division_number = ?';
      params.push(parseInt(gsd));
    }
    
    if (status) {
      sql += ' AND mp.stock_status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY mp.created_at DESC';
    
    const data = await query(sql, params);
    return data || [];
  } catch (error: any) {
    console.error('Error fetching marketplace report data:', error);
    return [];
  }
}

// Get comprehensive user data with all related details for reports
export async function getComprehensiveUserReportData(role?: string, gsd?: string, status?: string) {
  try {
    let sql = `
      SELECT 
        u.id,
        u.full_name as fullName,
        u.phone,
        u.email,
        u.role,
        u.farmer_id,
        u.customer_id,
        gsd.division_number as gsd,
        gsd.division_name as location,
        u.address,
        DATE(u.created_at) as dateJoined,
        u.last_login_at as lastLogin,
        u.is_active as accountStatus,
        u.is_verified as verificationStatus,
        u.rating,
        u.review_count as reviewCount,
        u.subscription_plan as subscriptionPlan,
        u.organic_certified as organicCertified,
        u.cooperative_member as cooperativeMember,
        u.device_type as deviceType,
        u.transaction_count as transactionCount,
        u.notification_count as notificationCount,
        u.unread_message_count as unreadMessages,
        u.last_activity as lastActivity,
        -- Farmer-specific data
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM crops c WHERE c.farmer_id = u.id
          )
          ELSE 0
        END as cropsCount,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COALESCE(SUM(c.planted_area), 0) FROM crops c WHERE c.farmer_id = u.id
          )
          ELSE 0
        END as totalLandArea,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM harvests h WHERE h.farmer_id = u.id
          )
          ELSE 0
        END as harvestsCount,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM lands l WHERE l.farmer_id = u.id
          )
          ELSE 0
        END as landsCount,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM equipment e WHERE e.farmer_id = u.id
          )
          ELSE 0
        END as equipmentCount,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COALESCE(SUM(s.total_amount), 0) FROM sales s WHERE s.farmer_id = u.id
          )
          ELSE (
            SELECT COALESCE(SUM(p.total_amount), 0) FROM purchases p WHERE p.customer_id = u.id
          )
        END as totalRevenue,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM marketplace_products mp WHERE mp.farmer_id = u.id
          )
          ELSE 0
        END as marketplaceProducts,
        CASE 
          WHEN u.role = 'farmer' THEN (
            SELECT COUNT(*) FROM sales_transactions st WHERE st.farmer_id = u.id
          )
          ELSE (
            SELECT COUNT(*) FROM sales_transactions st WHERE st.customer_id = u.id
          )
        END as transactionCount,
        u.created_at as createdAt,
        u.updated_at as updatedAt
      FROM users u
      LEFT JOIN grama_sewa_divisions gsd ON u.grama_sewa_division_id = gsd.id
      WHERE u.is_active = TRUE
    `;
    
    const params: any[] = [];
    
    if (role && role !== 'all') {
      sql += ' AND u.role = ?';
      params.push(role);
    }
    
    if (gsd) {
      sql += ' AND gsd.division_number = ?';
      params.push(parseInt(gsd));
    }
    
    if (status && status !== 'all') {
      sql += ' AND u.is_active = ?';
      params.push(status === 'active');
    }
    
    sql += ' ORDER BY u.created_at DESC';
    
    const data = await query(sql, params);
    return data || [];
  } catch (error: any) {
    console.error('Error fetching comprehensive user report data:', error);
    return [];
  }
}