import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/database';
import { logLandActivity } from '@/lib/activity-logger';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const farmerId = searchParams.get('farmerId');
    
    if (!farmerId) {
      return NextResponse.json(
        { error: 'Farmer ID is required' },
        { status: 400 }
      );
    }

    console.log('Fetching lands for farmer:', farmerId);
    
    // Use the user's ID to fetch lands
    const lands = await query(
      `SELECT * FROM lands WHERE farmer_id = ? ORDER BY created_at DESC`,
      [farmerId]
    );

    console.log('Fetched lands:', lands?.length || 0);

    return NextResponse.json({
      success: true,
      data: lands || []
    });

  } catch (error: any) {
    console.error('Error fetching lands:', error);
    return NextResponse.json(
      { error: 'Failed to fetch lands', details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const landData = await request.json();
    
    // Validate required fields
    if (!landData.farmer_id || !landData.land_title || !landData.land_type || !landData.total_area_hectares) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    console.log('Creating land with data:', landData);

    const sql = `
      INSERT INTO lands (
        id, farmer_id, land_title, land_type, total_area_hectares, 
        cultivated_area_hectares, soil_type, ownership_type, address, 
        status, created_at, updated_at
      ) VALUES (
        UUID(), ?, ?, ?, ?, ?, ?, ?, ?, 'active', NOW(), NOW()
      )
    `;

    const params = [
      landData.farmer_id,
      landData.land_title,
      landData.land_type,
      landData.total_area_hectares,
      0, // cultivated_area_hectares starts at 0 - no land is cultivated yet
      landData.soil_type || null,
      landData.ownership_type || 'owned',
      landData.address || landData.location || null
    ];

    console.log('Executing SQL:', sql);
    console.log('With params:', params);

    const result = await query(sql, params);

    if (!result) {
      return NextResponse.json(
        { error: 'Failed to create land record' },
        { status: 500 }
      );
    }

    // Get the created land record
    const createdLand = await query(
      'SELECT * FROM lands WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 1',
      [landData.farmer_id]
    ) as any[];

    const landRecord = createdLand?.[0];
    console.log('Created land:', landRecord || null);

    // Log the activity
    if (landRecord) {
      await logLandActivity(
        landData.farmer_id,
        'create',
        landRecord,
        landRecord.id,
        `Registered new land: ${landData.land_title}`
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Land registered successfully',
      data: landRecord || null
    });

  } catch (error: any) {
    console.error('Error creating land:', error);
    return NextResponse.json(
      { error: 'Failed to create land record', details: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const landId = searchParams.get('landId');
    const farmerId = searchParams.get('farmerId');
    
    if (!landId || !farmerId) {
      return NextResponse.json(
        { error: 'Land ID and Farmer ID are required' },
        { status: 400 }
      );
    }

    console.log('Deleting land:', landId, 'for farmer:', farmerId);
    
    // Delete the land record
    const result = await query(
      'DELETE FROM lands WHERE id = ? AND farmer_id = ?',
      [landId, farmerId]
    );

    if (!result) {
      return NextResponse.json(
        { error: 'Failed to delete land record' },
        { status: 500 }
      );
    }

    console.log('Land deleted successfully');

    return NextResponse.json({
      success: true,
      message: 'Land deleted successfully'
    });

  } catch (error: any) {
    console.error('Error deleting land:', error);
    return NextResponse.json(
      { error: 'Failed to delete land', details: error.message },
      { status: 500 }
    );
  }
}