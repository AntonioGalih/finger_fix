"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { createClient } from "@/utils/supabase/client"
import { toast } from "sonner"

export default function TestFingerPage() {
  const [loading, setLoading] = React.useState(false)
  const [data, setData] = React.useState<any>(null)

  const testConnection = async () => {
    setLoading(true)
    try {
      const supabase = createClient()
      
      // Test 1: Get current user
      const { data: userData, error: userError } = await supabase.auth.getUser()
      console.log('User data:', userData)
      
      if (userError) {
        toast.error(`User error: ${userError.message}`)
        return
      }

      // Test 2: Get organization_members
      const { data: members, error: membersError } = await supabase
        .from('organization_members')
        .select('*')
        .limit(5)
      
      console.log('Members data:', members)
      
      if (membersError) {
        toast.error(`Members error: ${membersError.message}`)
        return
      }

      // Test 3: Get attendance_devices
      const { data: devices, error: devicesError } = await supabase
        .from('attendance_devices')
        .select('device_code, device_name')
        .eq('is_active', true)
        .limit(5)
      
      console.log('Devices data:', devices)
      
      if (devicesError) {
        toast.error(`Devices error: ${devicesError.message}`)
        return
      }

      setData({
        user: userData.user,
        members: members,
        devices: devices
      })
      
      toast.success('Test berhasil! Cek console.')
    } catch (error: any) {
      console.error('Test error:', error)
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  const testInsertCommand = async () => {
    setLoading(true)
    try {
      const supabase = createClient()
      
      const testPayload = {
        user_id: "ca16d6e5-494d-40fd-9fa5-3703d1d2ffe0",
        name: "Test User"
      }

      console.log('Inserting command with payload:', testPayload)

      const { data, error } = await supabase
        .from('device_commands')
        .insert({
          device_code: 'SMK_FP_01',
          command_type: 'REGISTER',
          payload: testPayload,
          status: 'PENDING'
        })
        .select()
        .single()

      if (error) {
        console.error('Insert error:', error)
        toast.error(`Insert failed: ${error.message}`)
        return
      }

      console.log('Insert success:', data)
      toast.success('Command inserted successfully!')
    } catch (error: any) {
      console.error('Test insert error:', error)
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 w-full">
      <div className="w-full space-y-6">
        <h1 className="text-3xl font-bold">Test Fingerprint Connection</h1>
        
        <div className="space-y-4">
          <Button 
            onClick={testConnection} 
            disabled={loading}
            className="w-full"
          >
            {loading ? 'Testing...' : 'Test Database Connection'}
          </Button>

          <Button 
            onClick={testInsertCommand} 
            disabled={loading}
            variant="secondary"
            className="w-full"
          >
            {loading ? 'Testing...' : 'Test Insert Command'}
          </Button>

          {data && (
            <div className="bg-card p-4 rounded-lg border">
              <h3 className="font-bold mb-2">Test Results:</h3>
              <pre className="text-xs overflow-auto">
                {JSON.stringify(data, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
