
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "appointments": {
                  Row: {
                    "clinic": string | null,"created_at": string,"household_id": string,"id": string,"notes": string | null,"pet_id": string,"reason": string | null,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic"?: string | null,"created_at"?: string,"household_id": string,"id"?: string,"notes"?: string | null,"pet_id": string,"reason"?: string | null,"starts_at": string
                  }
                  Update: {
                    "clinic"?: string | null,"created_at"?: string,"household_id"?: string,"id"?: string,"notes"?: string | null,"pet_id"?: string,"reason"?: string | null,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"care_logs": {
                  Row: {
                    "household_id": string,"id": string,"label": string | null,"logged_at": string,"logged_by": string | null,"note": string | null,"pet_id": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"id"?: string,"label"?: string | null,"logged_at"?: string,"logged_by"?: string | null,"note"?: string | null,"pet_id": string,"type": string
                  }
                  Update: {
                    "household_id"?: string,"id"?: string,"label"?: string | null,"logged_at"?: string,"logged_by"?: string | null,"note"?: string | null,"pet_id"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_logs_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"household_invites": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"expires_at": string,"household_id": string,"id": string,"max_uses": number | null,"use_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"expires_at": string,"household_id": string,"id"?: string,"max_uses"?: number | null,"use_count"?: number
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"household_id"?: string,"id"?: string,"max_uses"?: number | null,"use_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_invites_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"household_members": {
                  Row: {
                    "display_name": string,"household_id": string,"joined_at": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "display_name": string,"household_id": string,"joined_at"?: string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "display_name"?: string,"household_id"?: string,"joined_at"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"name": string,"vet_clinic_address": string | null,"vet_clinic_name": string | null,"vet_clinic_phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"vet_clinic_address"?: string | null,"vet_clinic_name"?: string | null,"vet_clinic_phone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"vet_clinic_address"?: string | null,"vet_clinic_name"?: string | null,"vet_clinic_phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"medication_doses": {
                  Row: {
                    "given_at": string,"given_by": string | null,"household_id": string,"id": string,"medication_id": string,"note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "given_at"?: string,"given_by"?: string | null,"household_id": string,"id"?: string,"medication_id": string,"note"?: string | null
                  }
                  Update: {
                    "given_at"?: string,"given_by"?: string | null,"household_id"?: string,"id"?: string,"medication_id"?: string,"note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "medication_doses_medication_id_household_id_fkey"
      columns: ["medication_id","household_id"]
isOneToOne: false
      referencedRelation: "medications"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"medications": {
                  Row: {
                    "active": boolean,"created_at": string,"dose": string | null,"end_date": string | null,"frequency": string,"household_id": string,"id": string,"interval_days": number | null,"name": string,"notes": string | null,"pet_id": string,"start_date": string,"times_of_day": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"dose"?: string | null,"end_date"?: string | null,"frequency"?: string,"household_id": string,"id"?: string,"interval_days"?: number | null,"name": string,"notes"?: string | null,"pet_id": string,"start_date"?: string,"times_of_day"?: (string)[]
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"dose"?: string | null,"end_date"?: string | null,"frequency"?: string,"household_id"?: string,"id"?: string,"interval_days"?: number | null,"name"?: string,"notes"?: string | null,"pet_id"?: string,"start_date"?: string,"times_of_day"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "medications_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"pet_photos": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"path": string,"pet_id": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id": string,"id"?: string,"path": string,"pet_id": string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"path"?: string,"pet_id"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_photos_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"pets": {
                  Row: {
                    "birthday": string | null,"breed": string | null,"created_at": string,"feedings": (string)[],"household_id": string,"id": string,"name": string,"neutered": boolean | null,"notes": string | null,"photo_path": string | null,"quick_logs": (string)[],"sex": string,"species": string,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "birthday"?: string | null,"breed"?: string | null,"created_at"?: string,"feedings"?: (string)[],"household_id": string,"id"?: string,"name": string,"neutered"?: boolean | null,"notes"?: string | null,"photo_path"?: string | null,"quick_logs"?: (string)[],"sex"?: string,"species": string,"weight_kg"?: number | null
                  }
                  Update: {
                    "birthday"?: string | null,"breed"?: string | null,"created_at"?: string,"feedings"?: (string)[],"household_id"?: string,"id"?: string,"name"?: string,"neutered"?: boolean | null,"notes"?: string | null,"photo_path"?: string | null,"quick_logs"?: (string)[],"sex"?: string,"species"?: string,"weight_kg"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"push_sent": {
                  Row: {
                    "reminder_key": string,"sent_at": string,"subscription_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "reminder_key": string,"sent_at"?: string,"subscription_id": string
                  }
                  Update: {
                    "reminder_key"?: string,"sent_at"?: string,"subscription_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_sent_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "push_subscriptions"
      referencedColumns: ["id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"household_id": string,"id": string,"p256dh": string,"time_zone": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"household_id": string,"id"?: string,"p256dh": string,"time_zone"?: string,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"household_id"?: string,"id"?: string,"p256dh"?: string,"time_zone"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_household_id_user_id_fkey"
      columns: ["household_id","user_id"]
isOneToOne: false
      referencedRelation: "household_members"
      referencedColumns: ["household_id","user_id"]
    }
                  ]
                },"symptom_checks": {
                  Row: {
                    "created_at": string,"created_by": string | null,"household_id": string,"id": string,"input": NonNullable<Json>,"pet_id": string,"red_flags": (string)[],"result": Json | null,"urgency": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"household_id": string,"id"?: string,"input": NonNullable<Json>,"pet_id": string,"red_flags"?: (string)[],"result"?: Json | null,"urgency": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"household_id"?: string,"id"?: string,"input"?: NonNullable<Json>,"pet_id"?: string,"red_flags"?: (string)[],"result"?: Json | null,"urgency"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "symptom_checks_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"weights": {
                  Row: {
                    "household_id": string,"id": string,"measured_at": string,"pet_id": string,"weight_kg": number
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"id"?: string,"measured_at"?: string,"pet_id": string,"weight_kg": number
                  }
                  Update: {
                    "household_id"?: string,"id"?: string,"measured_at"?: string,"pet_id"?: string,"weight_kg"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "weights_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                }
          }
          Views: {
            "last_care_logs": {
                  Row: {
                    "household_id": string,"logged_at": string,"logged_by": string | null,"pet_id": string,"type": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "care_logs_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                }
          }
          Functions: {
            "create_household":
{ Args: { "household_name": string,"member_display_name": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"id": string,
"name": string,
"vet_clinic_address": string | null,
"vet_clinic_name": string | null,
"vet_clinic_phone": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "households"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_household_invite":
{ Args: { "single_use"?: boolean,"target_household_id": string,"valid_days"?: number }; Returns: {
              "code": string,
"created_at": string,
"created_by": string | null,
"expires_at": string,
"household_id": string,
"id": string,
"max_uses": number | null,
"use_count": number
            }
                          SetofOptions: {
        from: "*"
        to: "household_invites"
        isOneToOne: true
        isSetofReturn: false
      } },
"get_household_invite":
{ Args: { "invite_code": string }; Returns: {
              "expires_at": string,"household_name": string,"invited_by": string,"status": string
            }[]
                           },
"join_household":
{ Args: { "invite_code": string,"member_display_name": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"id": string,
"name": string,
"vet_clinic_address": string | null,
"vet_clinic_name": string | null,
"vet_clinic_phone": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "households"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
