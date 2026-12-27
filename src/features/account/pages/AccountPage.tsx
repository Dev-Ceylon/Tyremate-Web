"use client"
import { LoadingState } from "../../../shared/ui/progress"
import { useUserProfile } from "../hooks/useUserProfile"
import { ProfileHeroCard } from "../components/ProfileHeroCard"
import { ProfileDetailsFormCard } from "../components/ProfileDetailsFormCard"
import { ChangePasswordCard } from "../components/ChangePasswordCard"
import { RolesPermissionsCard } from "../components/RolesPermissionsCard"

export default function AccountPage() {
  const vm = useUserProfile()

  return (
    <main className="app-shell tm-admin">
      {vm.loading ? (
        <LoadingState message="Loading user profile…" />
      ) : vm.profile ? (
        <>
          <ProfileHeroCard profile={vm.profile} />

          <div className="tm-profile-layout">
            <div className="tm-profile-main">
              <ProfileDetailsFormCard
                branches={vm.branches}
                saving={vm.saving}
                error={vm.error}
                displayName={vm.displayName}
                setDisplayName={vm.setDisplayName}
                employeeCode={vm.employeeCode}
                setEmployeeCode={vm.setEmployeeCode}
                jobTitle={vm.jobTitle}
                setJobTitle={vm.setJobTitle}
                department={vm.department}
                setDepartment={vm.setDepartment}
                branchId={vm.branchId}
                setBranchId={vm.setBranchId}
                nicOrIdNo={vm.nicOrIdNo}
                setNicOrIdNo={vm.setNicOrIdNo}
                email={vm.email}
                setEmail={vm.setEmail}
                phone={vm.phone}
                setPhone={vm.setPhone}
                secondaryPhone={vm.secondaryPhone}
                setSecondaryPhone={vm.setSecondaryPhone}
                address={vm.address}
                setAddress={vm.setAddress}
                emergencyContactName={vm.emergencyContactName}
                setEmergencyContactName={vm.setEmergencyContactName}
                emergencyContactPhone={vm.emergencyContactPhone}
                setEmergencyContactPhone={vm.setEmergencyContactPhone}
                bio={vm.bio}
                setBio={vm.setBio}
                avatarColor={vm.avatarColor}
                setAvatarColor={vm.setAvatarColor}
                onSubmit={vm.handleSave}
                onReset={vm.handleReset}
              />
            </div>

            <aside className="tm-profile-side">
              <ChangePasswordCard />
              <RolesPermissionsCard roles={vm.profile.Roles} permissions={vm.profile.Permissions} />
            </aside>
          </div>
        </>
      ) : (
        <p className="tm-message tm-message-error" role="alert">
          {vm.error || "Unable to load profile."}
        </p>
      )}
    </main>
  )
}
