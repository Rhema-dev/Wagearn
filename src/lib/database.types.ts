// Generated from the SQL migrations. Run npm run db:types to refresh.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];
export type Database = {
  public: {
    Tables: {
      activities: {
        Row: {
          id: string;
          competition_id: string;
          actor_id: string | null;
          activity_type: string;
          safe_metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          competition_id: string;
          actor_id?: string | null;
          activity_type: string;
          safe_metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          competition_id?: string;
          actor_id?: string | null;
          activity_type?: string;
          safe_metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'activities_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'activities_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          competition_id: string | null;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string;
          safe_change_metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          competition_id?: string | null;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id: string;
          safe_change_metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          competition_id?: string | null;
          actor_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string;
          safe_change_metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_logs_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'audit_logs_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
        ];
      };
      competition_members: {
        Row: {
          id: string;
          competition_id: string;
          user_id: string;
          membership_status: string;
          accepted_rule_version: number;
          accepted_at: string;
          joined_at: string;
          withdrawn_at: string | null;
        };
        Insert: {
          id?: string;
          competition_id: string;
          user_id: string;
          membership_status: string;
          accepted_rule_version: number;
          accepted_at?: string;
          joined_at?: string;
          withdrawn_at?: string | null;
        };
        Update: {
          id?: string;
          competition_id?: string;
          user_id?: string;
          membership_status?: string;
          accepted_rule_version?: number;
          accepted_at?: string;
          joined_at?: string;
          withdrawn_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'competition_members_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'competition_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      competition_roles: {
        Row: { competition_id: string; user_id: string; role: string };
        Insert: { competition_id: string; user_id: string; role: string };
        Update: { competition_id?: string; user_id?: string; role?: string };
        Relationships: [
          {
            foreignKeyName: 'competition_roles_competition_id_user_id_fkey';
            columns: ['competition_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'competition_members';
            referencedColumns: ['competition_id', 'user_id'];
          },
        ];
      };
      competition_rules: {
        Row: {
          id: string;
          competition_id: string;
          version: number;
          allowed_income_categories: string[];
          eligible_expense_categories: string[];
          excluded_transaction_types: string[];
          proof_required: boolean;
          refund_policy: boolean;
          sharing_policy: string;
          custom_rules: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          competition_id: string;
          version: number;
          allowed_income_categories: string[];
          eligible_expense_categories: string[];
          excluded_transaction_types?: string[];
          proof_required: boolean;
          refund_policy: boolean;
          sharing_policy: string;
          custom_rules?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          competition_id?: string;
          version?: number;
          allowed_income_categories?: string[];
          eligible_expense_categories?: string[];
          excluded_transaction_types?: string[];
          proof_required?: boolean;
          refund_policy?: boolean;
          sharing_policy?: string;
          custom_rules?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'competition_rules_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
        ];
      };
      competition_submissions: {
        Row: {
          id: string;
          competition_id: string;
          transaction_id: string;
          submitted_by: string;
          version: number;
          original_amount_minor: number;
          original_currency: string;
          conversion_rate: number;
          conversion_rate_source: string | null;
          conversion_rate_date: string | null;
          converted_amount_minor: number;
          contribution_amount_minor: number;
          transaction_type_snapshot: string;
          category_snapshot: string | null;
          occurred_at_snapshot: string;
          shared_title: string | null;
          status: string;
          submitted_at: string;
          accepted_at: string | null;
          supersedes_submission_id: string | null;
        };
        Insert: {
          id?: string;
          competition_id: string;
          transaction_id: string;
          submitted_by: string;
          version: number;
          original_amount_minor: number;
          original_currency: string;
          conversion_rate: number;
          conversion_rate_source?: string | null;
          conversion_rate_date?: string | null;
          converted_amount_minor: number;
          contribution_amount_minor: number;
          transaction_type_snapshot: string;
          category_snapshot?: string | null;
          occurred_at_snapshot: string;
          shared_title?: string | null;
          status: string;
          submitted_at?: string;
          accepted_at?: string | null;
          supersedes_submission_id?: string | null;
        };
        Update: {
          id?: string;
          competition_id?: string;
          transaction_id?: string;
          submitted_by?: string;
          version?: number;
          original_amount_minor?: number;
          original_currency?: string;
          conversion_rate?: number;
          conversion_rate_source?: string | null;
          conversion_rate_date?: string | null;
          converted_amount_minor?: number;
          contribution_amount_minor?: number;
          transaction_type_snapshot?: string;
          category_snapshot?: string | null;
          occurred_at_snapshot?: string;
          shared_title?: string | null;
          status?: string;
          submitted_at?: string;
          accepted_at?: string | null;
          supersedes_submission_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'competition_submissions_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'competition_submissions_original_currency_fkey';
            columns: ['original_currency'];
            isOneToOne: false;
            referencedRelation: 'currencies';
            referencedColumns: ['code'];
          },
          {
            foreignKeyName: 'competition_submissions_submitted_by_fkey';
            columns: ['submitted_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'competition_submissions_supersedes_submission_id_fkey';
            columns: ['supersedes_submission_id'];
            isOneToOne: false;
            referencedRelation: 'competition_submissions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'competition_submissions_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
        ];
      };
      competitions: {
        Row: {
          id: string;
          created_by: string;
          name: string;
          description: string;
          cover_path: string | null;
          competition_type: string;
          status: string;
          base_currency: string;
          timezone: string;
          starts_at: string;
          ends_at: string;
          submission_deadline: string;
          review_deadline: string;
          scoring_type: string;
          target_amount_minor: number | null;
          verification_mode: string;
          participant_limit: number;
          rule_version: number;
          rules_locked_at: string | null;
          completed_at: string | null;
          cancellation_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          created_by: string;
          name: string;
          description?: string;
          cover_path?: string | null;
          competition_type: string;
          status?: string;
          base_currency: string;
          timezone: string;
          starts_at: string;
          ends_at: string;
          submission_deadline: string;
          review_deadline: string;
          scoring_type: string;
          target_amount_minor?: number | null;
          verification_mode?: string;
          participant_limit: number;
          rule_version?: number;
          rules_locked_at?: string | null;
          completed_at?: string | null;
          cancellation_reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          created_by?: string;
          name?: string;
          description?: string;
          cover_path?: string | null;
          competition_type?: string;
          status?: string;
          base_currency?: string;
          timezone?: string;
          starts_at?: string;
          ends_at?: string;
          submission_deadline?: string;
          review_deadline?: string;
          scoring_type?: string;
          target_amount_minor?: number | null;
          verification_mode?: string;
          participant_limit?: number;
          rule_version?: number;
          rules_locked_at?: string | null;
          completed_at?: string | null;
          cancellation_reason?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'competitions_base_currency_fkey';
            columns: ['base_currency'];
            isOneToOne: false;
            referencedRelation: 'currencies';
            referencedColumns: ['code'];
          },
          {
            foreignKeyName: 'competitions_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      currencies: {
        Row: { code: string; precision: number };
        Insert: { code: string; precision: number };
        Update: { code?: string; precision?: number };
        Relationships: [];
      };
      deletion_requests: {
        Row: { user_id: string; requested_at: string };
        Insert: { user_id: string; requested_at?: string };
        Update: { user_id?: string; requested_at?: string };
        Relationships: [
          {
            foreignKeyName: 'deletion_requests_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      disputes: {
        Row: {
          id: string;
          submission_id: string;
          raised_by: string;
          reason: string;
          status: string;
          resolution: string | null;
          resolved_by: string | null;
          resolved_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          submission_id: string;
          raised_by: string;
          reason: string;
          status?: string;
          resolution?: string | null;
          resolved_by?: string | null;
          resolved_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          submission_id?: string;
          raised_by?: string;
          reason?: string;
          status?: string;
          resolution?: string | null;
          resolved_by?: string | null;
          resolved_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'disputes_raised_by_fkey';
            columns: ['raised_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'disputes_resolved_by_fkey';
            columns: ['resolved_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'disputes_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: false;
            referencedRelation: 'competition_submissions';
            referencedColumns: ['id'];
          },
        ];
      };
      financial_goals: {
        Row: {
          id: string;
          user_id: string;
          competition_id: string | null;
          title: string;
          target_amount_minor: number;
          currency: string;
          starts_at: string;
          ends_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          competition_id?: string | null;
          title: string;
          target_amount_minor: number;
          currency: string;
          starts_at: string;
          ends_at: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          competition_id?: string | null;
          title?: string;
          target_amount_minor?: number;
          currency?: string;
          starts_at?: string;
          ends_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'financial_goals_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'financial_goals_currency_fkey';
            columns: ['currency'];
            isOneToOne: false;
            referencedRelation: 'currencies';
            referencedColumns: ['code'];
          },
          {
            foreignKeyName: 'financial_goals_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      income_categories: {
        Row: {
          id: string;
          user_id: string | null;
          name: string;
          type: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          name: string;
          type: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          name?: string;
          type?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'income_categories_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      income_sources: {
        Row: { id: string; user_id: string; name: string; created_at: string };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'income_sources_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      invitation_redemptions: {
        Row: { invitation_id: string; user_id: string; redeemed_at: string };
        Insert: {
          invitation_id: string;
          user_id: string;
          redeemed_at?: string;
        };
        Update: {
          invitation_id?: string;
          user_id?: string;
          redeemed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'invitation_redemptions_invitation_id_fkey';
            columns: ['invitation_id'];
            isOneToOne: false;
            referencedRelation: 'invitations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invitation_redemptions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      invitations: {
        Row: {
          id: string;
          competition_id: string;
          created_by: string;
          invited_user_id: string | null;
          token_hash: string;
          referee: boolean;
          status: string;
          expires_at: string;
          max_uses: number;
          use_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          competition_id: string;
          created_by: string;
          invited_user_id?: string | null;
          token_hash: string;
          referee?: boolean;
          status?: string;
          expires_at: string;
          max_uses: number;
          use_count?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          competition_id?: string;
          created_by?: string;
          invited_user_id?: string | null;
          token_hash?: string;
          referee?: boolean;
          status?: string;
          expires_at?: string;
          max_uses?: number;
          use_count?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'invitations_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invitations_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invitations_invited_user_id_fkey';
            columns: ['invited_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      leaderboard_snapshots: {
        Row: {
          id: string;
          competition_id: string;
          user_id: string;
          score_amount_minor: number;
          gross_amount_minor: number;
          expense_amount_minor: number;
          rank: number | null;
          snapshot_at: string;
          is_final: boolean;
        };
        Insert: {
          id?: string;
          competition_id: string;
          user_id: string;
          score_amount_minor: number;
          gross_amount_minor: number;
          expense_amount_minor: number;
          rank?: number | null;
          snapshot_at: string;
          is_final?: boolean;
        };
        Update: {
          id?: string;
          competition_id?: string;
          user_id?: string;
          score_amount_minor?: number;
          gross_amount_minor?: number;
          expense_amount_minor?: number;
          rank?: number | null;
          snapshot_at?: string;
          is_final?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'leaderboard_snapshots_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'leaderboard_snapshots_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_preferences: {
        Row: { user_id: string; preference_key: string; enabled: boolean };
        Insert: { user_id: string; preference_key: string; enabled: boolean };
        Update: {
          user_id?: string;
          preference_key?: string;
          enabled?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          related_entity_id: string | null;
          deduplication_key: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          related_entity_id?: string | null;
          deduplication_key: string;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: string;
          title?: string;
          body?: string;
          related_entity_id?: string | null;
          deduplication_key?: string;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      payment_proofs: {
        Row: {
          id: string;
          transaction_id: string;
          uploaded_by: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          file_size: number;
          file_hash: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          transaction_id: string;
          uploaded_by: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          file_size: number;
          file_hash: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          transaction_id?: string;
          uploaded_by?: string;
          storage_path?: string;
          file_name?: string;
          mime_type?: string;
          file_size?: number;
          file_hash?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payment_proofs_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payment_proofs_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          id: string;
          username: string | null;
          display_name: string | null;
          avatar_path: string | null;
          preferred_currency: string;
          timezone: string;
          onboarding_completed: boolean;
          disabled_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          display_name?: string | null;
          avatar_path?: string | null;
          preferred_currency?: string;
          timezone?: string;
          onboarding_completed?: boolean;
          disabled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string | null;
          display_name?: string | null;
          avatar_path?: string | null;
          preferred_currency?: string;
          timezone?: string;
          onboarding_completed?: boolean;
          disabled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_preferred_currency_fkey';
            columns: ['preferred_currency'];
            isOneToOne: false;
            referencedRelation: 'currencies';
            referencedColumns: ['code'];
          },
        ];
      };
      proof_uploads: {
        Row: {
          id: string;
          user_id: string;
          transaction_id: string;
          file_name: string;
          mime_type: string;
          file_size: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          transaction_id: string;
          file_name: string;
          mime_type: string;
          file_size: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          transaction_id?: string;
          file_name?: string;
          mime_type?: string;
          file_size?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'proof_uploads_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'proof_uploads_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      submission_proofs: {
        Row: { submission_id: string; proof_id: string };
        Insert: { submission_id: string; proof_id: string };
        Update: { submission_id?: string; proof_id?: string };
        Relationships: [
          {
            foreignKeyName: 'submission_proofs_proof_id_fkey';
            columns: ['proof_id'];
            isOneToOne: false;
            referencedRelation: 'payment_proofs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'submission_proofs_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: false;
            referencedRelation: 'competition_submissions';
            referencedColumns: ['id'];
          },
        ];
      };
      submission_reviews: {
        Row: {
          id: string;
          submission_id: string;
          reviewer_id: string;
          decision: string;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          submission_id: string;
          reviewer_id: string;
          decision: string;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          submission_id?: string;
          reviewer_id?: string;
          decision?: string;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'submission_reviews_reviewer_id_fkey';
            columns: ['reviewer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'submission_reviews_submission_id_fkey';
            columns: ['submission_id'];
            isOneToOne: false;
            referencedRelation: 'competition_submissions';
            referencedColumns: ['id'];
          },
        ];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string;
          transaction_type: string;
          title: string;
          amount_minor: number;
          currency: string;
          category_id: string | null;
          source_id: string | null;
          occurred_at: string;
          payment_method: string | null;
          private_notes: string | null;
          transaction_reference: string | null;
          related_transaction_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          transaction_type: string;
          title: string;
          amount_minor: number;
          currency: string;
          category_id?: string | null;
          source_id?: string | null;
          occurred_at: string;
          payment_method?: string | null;
          private_notes?: string | null;
          transaction_reference?: string | null;
          related_transaction_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          transaction_type?: string;
          title?: string;
          amount_minor?: number;
          currency?: string;
          category_id?: string | null;
          source_id?: string | null;
          occurred_at?: string;
          payment_method?: string | null;
          private_notes?: string | null;
          transaction_reference?: string | null;
          related_transaction_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'transactions_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'income_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'transactions_currency_fkey';
            columns: ['currency'];
            isOneToOne: false;
            referencedRelation: 'currencies';
            referencedColumns: ['code'];
          },
          {
            foreignKeyName: 'transactions_related_transaction_id_fkey';
            columns: ['related_transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'transactions_source_id_fkey';
            columns: ['source_id'];
            isOneToOne: false;
            referencedRelation: 'income_sources';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'transactions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_blocks: {
        Row: { user_id: string; blocked_user_id: string };
        Insert: { user_id: string; blocked_user_id: string };
        Update: { user_id?: string; blocked_user_id?: string };
        Relationships: [
          {
            foreignKeyName: 'user_blocks_blocked_user_id_fkey';
            columns: ['blocked_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_blocks_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_reports: {
        Row: {
          id: string;
          reporter_id: string;
          reported_user_id: string;
          competition_id: string;
          reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          reporter_id: string;
          reported_user_id: string;
          competition_id: string;
          reason: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          reporter_id?: string;
          reported_user_id?: string;
          competition_id?: string;
          reason?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_reports_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_reports_reported_user_id_fkey';
            columns: ['reported_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      wrapped_reports: {
        Row: {
          id: string;
          competition_id: string;
          user_id: string | null;
          report_type: string;
          statistics_json: Json;
          calculation_version: number;
          generated_at: string;
        };
        Insert: {
          id?: string;
          competition_id: string;
          user_id?: string | null;
          report_type: string;
          statistics_json: Json;
          calculation_version?: number;
          generated_at?: string;
        };
        Update: {
          id?: string;
          competition_id?: string;
          user_id?: string | null;
          report_type?: string;
          statistics_json?: Json;
          calculation_version?: number;
          generated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wrapped_reports_competition_id_fkey';
            columns: ['competition_id'];
            isOneToOne: false;
            referencedRelation: 'competitions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wrapped_reports_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      accept_invitation: {
        Args: {
          token: string | null;
          invitation: string | null;
          version: number | null;
        };
        Returns: string;
      };
      accept_rules: {
        Args: { cid: string | null; version: number | null };
        Returns: undefined;
      };
      accepted_entries: {
        Args: { cid: string | null };
        Returns: {
          id: string | null;
          submitted_by: string | null;
          title: string | null;
          transaction_type: string | null;
          amount_minor: string | null;
          occurred_at: string | null;
          category: string | null;
        }[];
      };
      begin_proof_upload: {
        Args: {
          uid: string | null;
          tid: string | null;
          filename: string | null;
          mime: string | null;
          bytes: number | null;
        };
        Returns: string;
      };
      cancel_competition: {
        Args: { cid: string | null; reason: string | null };
        Returns: undefined;
      };
      competition_timeline: {
        Args: { cid: string | null };
        Returns: {
          day: string | null;
          gross: string | null;
          net: string | null;
          payments: number | null;
        }[];
      };
      create_invitation: {
        Args: {
          cid: string | null;
          handle?: string | null;
          neutral?: boolean | null;
        };
        Returns: string;
      };
      create_rematch: {
        Args: {
          cid: string | null;
          starts: string | null;
          ends: string | null;
          notify_previous?: boolean | null;
        };
        Returns: string;
      };
      earning_days_leaderboard: {
        Args: { cid: string | null };
        Returns: {
          user_id: string | null;
          username: string | null;
          display_name: string | null;
          avatar_path: string | null;
          earning_days: number | null;
          current_streak: number | null;
          best_streak: number | null;
          day_rank: number | null;
        }[];
      };
      expired_proofs: {
        Args: Record<never, never>;
        Returns: { id: string | null; storage_path: string | null }[];
      };
      find_profile: {
        Args: { handle: string | null; cid?: string | null };
        Returns: {
          id: string | null;
          username: string | null;
          display_name: string | null;
          avatar_path: string | null;
        }[];
      };
      get_leaderboard: {
        Args: {
          cid: string | null;
          since_at?: string | null;
          until_at?: string | null;
        };
        Returns: {
          user_id: string | null;
          username: string | null;
          display_name: string | null;
          avatar_path: string | null;
          score: string | null;
          gross: string | null;
          expenses: string | null;
          rank: number | null;
          prior_rank: number | null;
          progress: string | null;
        }[];
      };
      invitation_decision: {
        Args: { invitation: string | null; decision: string | null };
        Returns: undefined;
      };
      invitation_preview: {
        Args: { token: string | null; invitation?: string | null };
        Returns: Json;
      };
      mark_notifications: { Args: { nid?: string | null }; Returns: undefined };
      member_profiles: {
        Args: { cid: string | null };
        Returns: {
          id: string | null;
          username: string | null;
          display_name: string | null;
          avatar_path: string | null;
          membership_status: string | null;
        }[];
      };
      proof_location: {
        Args: { pid: string | null };
        Returns: {
          storage_path: string | null;
          file_name: string | null;
          mime_type: string | null;
        }[];
      };
      proof_warnings: {
        Args: { cid: string | null };
        Returns: { submission_id: string | null }[];
      };
      publish_competition: { Args: { cid: string | null }; Returns: string };
      register_proof: {
        Args: {
          uid: string | null;
          tid: string | null;
          pid: string | null;
          original_name: string | null;
          mime: string | null;
          size_bytes: number | null;
          hash: string | null;
        };
        Returns: string;
      };
      remove_proof_record: { Args: { pid: string | null }; Returns: undefined };
      report_member: {
        Args: {
          cid: string | null;
          target: string | null;
          reason: string | null;
          block_user?: boolean | null;
        };
        Returns: undefined;
      };
      request_account_deletion: {
        Args: Record<never, never>;
        Returns: undefined;
      };
      review_submission: {
        Args: {
          sid: string | null;
          decision: string | null;
          reason?: string | null;
        };
        Returns: undefined;
      };
      save_competition: {
        Args: { payload: Json | null; cid?: string | null };
        Returns: string;
      };
      save_goal: { Args: { payload: Json | null }; Returns: undefined };
      save_profile: { Args: { payload: Json | null }; Returns: string };
      save_transaction: {
        Args: { payload: Json | null; tid?: string | null };
        Returns: string;
      };
      set_notification_preference: {
        Args: { kind: string | null; is_enabled: boolean | null };
        Returns: undefined;
      };
      submit_transaction: {
        Args: {
          cid: string | null;
          tid: string | null;
          payload: Json | null;
          replaces?: string | null;
        };
        Returns: string;
      };
      withdraw_competition: {
        Args: { cid: string | null };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

export type Row<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type RpcRow<T extends keyof Database['public']['Functions']> =
  Database['public']['Functions'][T]['Returns'] extends (infer R)[] ? R : never;
