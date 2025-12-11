"use server";

import { createClient } from "@/utils/supabase/server";

export interface Device {
  device_code: string;
  device_name: string;
  location: string | null;
  is_active: boolean;
}

export interface Member {
  id: number; // organization_member_id (INTEGER)
  employee_id: string; // NISN / NIP
  full_name: string; // first_name + last_name
  phone: string | null;
  email: string | null;
  department_name: string | null;
  user_id: string; // UUID user_profiles
  organization_id: number;
  finger1_registered: boolean;
  finger2_registered: boolean;
}

export interface CommandStatus {
  id: number;
  device_code: string;
  command_type: string;
  payload: {
    user_id: string;
    name: string;
  };
  status: 'PENDING' | 'EXECUTED' | 'FAILED';
  error_message?: string;
  created_at: string;
  executed_at: string | null;
}

/**
 * Get all organization members with fingerprint status
 */
export async function getMembers(organizationId?: number) {
  try {
    const supabase = await createClient();

    // Get current user's organization if not provided
    if (!organizationId) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { success: false, data: [], message: "User not logged in" };
      }

      const { data: member } = await supabase
        .from("organization_members")
        .select("organization_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!member) {
        return { success: false, data: [], message: "User not in organization" };
      }

      organizationId = member.organization_id;
    }

    // Query organization_members
    const { data, error } = await supabase
      .from('organization_members')
      .select('*')
      .eq('is_active', true)
      .eq('organization_id', organizationId)
      .order('created_at');

    if (error) {
      console.error('Error getting members:', error);
      return { success: false, data: [], message: error.message };
    }

    if (!data || data.length === 0) {
      return { success: true, data: [] };
    }

    // Get user_profiles
    const userIds = data.map((m: any) => m.user_id).filter(Boolean);
    if (userIds.length === 0) {
      return { success: true, data: [] };
    }

    const { data: profiles, error: profileError } = await supabase
      .from('user_profiles')
      .select('id, first_name, last_name, email, display_name, phone')
      .in('id', userIds);

    if (profileError) {
      console.error('Error getting profiles:', profileError);
    }

    const profileMap = new Map(profiles?.map((p: any) => [p.id, p]) || []);

    // Get departments
    const { data: departments, error: deptError } = await supabase
      .from('departments')
      .select('id, name')
      .eq('organization_id', organizationId);

    if (deptError) {
      console.error('Error getting departments:', deptError);
    }

    const deptMap = new Map(departments?.map((d: any) => [d.id, d.name]) || []);

    // Check biometric data untuk setiap member (skip if table doesn't exist)
    const membersWithFingerStatus = await Promise.all(
      data.map(async (member: any) => {
        let fingers: number[] = [];
        
        try {
          const { data: bioData, error: bioError } = await supabase
            .from('biometric_data')
            .select('finger_number')
            .eq('organization_member_id', member.id)
            .eq('biometric_type', 'fingerprint')
            .eq('is_active', true);

          if (!bioError && bioData) {
            fingers = bioData.map((b: any) => b.finger_number) || [];
          }
        } catch (e) {
          // Table might not exist, continue without fingerprint status
          console.log('biometric_data table not found, skipping fingerprint status');
        }

        const profile = profileMap.get(member.user_id);
        
        let fullName = 'Nama Tidak Ditemukan';
        
        if (profile) {
          if (profile.display_name && profile.display_name.trim() !== '') {
            fullName = profile.display_name.trim();
          } else if (profile.first_name || profile.last_name) {
            const firstName = (profile.first_name || '').trim();
            const lastName = (profile.last_name || '').trim();
            const combined = `${firstName} ${lastName}`.trim();
            
            if (combined !== '') {
              fullName = combined;
            }
          }
        }

        return {
          id: member.id,
          employee_id: member.employee_id || '-',
          full_name: fullName,
          phone: profile?.phone || '(No Number)',
          email: profile?.email || null,
          department_name: member.department_id ? deptMap.get(member.department_id) || '(Tidak Ada Kelas)' : '(Tidak Ada Kelas)',
          user_id: member.user_id || '',
          organization_id: member.organization_id,
          finger1_registered: fingers.includes(1),
          finger2_registered: fingers.includes(2),
        };
      })
    );

    return { success: true, data: membersWithFingerStatus };
  } catch (error: any) {
    console.error('Get members error:', error);
    return { success: false, data: [], message: error.message };
  }
}

/**
 * Get all active fingerprint devices
 */
export async function getActiveDevices() {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('attendance_devices')
      .select('device_code, device_name, location, is_active')
      .eq('is_active', true)
      .eq('device_type_id', 8) // 8 = Fingerprint ESP32
      .order('device_name');

    if (error) {
      console.error('Error getting devices:', error);
      return { success: false, data: [], message: error.message };
    }

    return { success: true, data: data || [] };
  } catch (error: any) {
    console.error('Get devices error:', error);
    return { success: false, data: [], message: error.message };
  }
}

/**
 * Start fingerprint registration
 * SESUAI DOKUMENTASI: payload harus JSON dengan user_id (UUID) dan name (String)
 */
export async function startRegistration(
  deviceCode: string,
  userId: string,
  userName: string,
  memberId: number,
  fingerNumber: 1 | 2
) {
  try {
    const supabase = await createClient();

    // Validasi UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(userId)) {
      console.error('Invalid UUID format:', userId);
      return {
        success: false,
        message: `UUID tidak valid: ${userId}`
      };
    }

    // PENTING: Payload WAJIB format JSON dengan user_id (UUID) dan name (String)
    // Sesuai dokumentasi: '{"user_id": "uuid", "name": "Nama"}'
    const payload = {
      user_id: userId,   // UUID dari user_profiles
      name: userName     // Nama untuk display di OLED mesin
    };

    console.log('Sending registration command:', {
      device_code: deviceCode,
      command_type: 'REGISTER',
      payload,
      status: 'PENDING'
    });

    const { data, error } = await supabase
      .from('device_commands')
      .insert({
        device_code: deviceCode,
        command_type: 'REGISTER',  // WAJIB HURUF BESAR
        payload: payload,           // JSON object (Supabase akan convert ke JSONB)
        status: 'PENDING'
      })
      .select()
      .single();

    if (error) {
      console.error('Error starting registration:', error);
      return {
        success: false,
        message: `Gagal mengirim perintah: ${error.message}`
      };
    }

    console.log('Command inserted successfully:', data);

    return {
      success: true,
      commandId: data.id,
      memberId,
      fingerNumber,
      message: `Perintah dikirim ke mesin ${deviceCode}. Silakan scan jari ${fingerNumber} di mesin.`
    };
  } catch (error: any) {
    console.error('Start registration error:', error);
    return {
      success: false,
      message: error.message || 'Terjadi kesalahan'
    };
  }
}

/**
 * Get command status by ID
 */
export async function getCommandStatus(commandId: number) {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('device_commands')
      .select('*')
      .eq('id', commandId)
      .single();

    if (error) {
      console.error('Error getting command status:', error);
      return { success: false, data: null, message: error.message };
    }

    return { success: true, data: data as CommandStatus };
  } catch (error: any) {
    console.error('Get command status error:', error);
    return { success: false, data: null, message: error.message };
  }
}

/**
 * Save biometric data after registration
 */
export async function saveBiometricData(
  organizationMemberId: number,
  fingerNumber: 1 | 2,
  templateData?: string
) {
  try {
    const supabase = await createClient();

    // Try to save to biometric_data table (create if doesn't exist)
    try {
      // Check apakah sudah ada data untuk finger ini
      const { data: existing, error: checkError } = await supabase
        .from('biometric_data')
        .select('id')
        .eq('organization_member_id', organizationMemberId)
        .eq('biometric_type', 'fingerprint')
        .eq('finger_number', fingerNumber)
        .maybeSingle();

      // If table doesn't exist, return success (table will be created later)
      if (checkError && checkError.code === '42P01') {
        console.log('biometric_data table does not exist yet');
        return {
          success: true,
          message: 'Registrasi berhasil (data biometrik akan tersimpan setelah tabel dibuat)'
        };
      }

      if (existing) {
        // Update existing
        const { error } = await supabase
          .from('biometric_data')
          .update({
            template_data: templateData || 'registered',
            enrollment_date: new Date().toISOString(),
            is_active: true,
            updated_at: new Date().toISOString()
          })
          .eq('id', existing.id);

        if (error) {
          console.error('Error updating biometric data:', error);
          return {
            success: false,
            message: `Gagal update: ${error.message}`
          };
        }
      } else {
        // Insert new
        const { error } = await supabase
          .from('biometric_data')
          .insert({
            organization_member_id: organizationMemberId,
            biometric_type: 'fingerprint',
            finger_number: fingerNumber,
            template_data: templateData || 'registered',
            is_active: true,
            enrollment_date: new Date().toISOString()
          });

        if (error) {
          console.error('Error inserting biometric data:', error);
          return {
            success: false,
            message: `Gagal simpan: ${error.message}`
          };
        }
      }

      return {
        success: true,
        message: 'Data biometrik berhasil disimpan'
      };
    } catch (tableError: any) {
      // If table doesn't exist, that's okay
      console.log('biometric_data table error:', tableError);
      return {
        success: true,
        message: 'Registrasi berhasil'
      };
    }
  } catch (error: any) {
    console.error('Save biometric data error:', error);
    return {
      success: false,
      message: error.message || 'Terjadi kesalahan saat simpan data'
    };
  }
}
