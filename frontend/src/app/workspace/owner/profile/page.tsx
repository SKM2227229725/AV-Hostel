
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';
import { AppShell } from '../../../../components/shell/AppShell';
import { useWorkspace } from '../../../../hooks/useWorkspace';
import { usePermissions } from '../../../../hooks/usePermissions';
import { ownerApi } from '../../../../lib/owner-api';
import { ApiError } from '../../../../lib/api-client';
import { formatDate } from '../../../../lib/format';
import {
  SanitizedOwnerProfile,
  OnboardingStateSummary,
  OwnerDocumentRef,
} from '../../../../types/owner';
import { ROLE_KEYS } from '../../../../types/auth';
import { Card } from '../../../../design-system/Card';
import { Badge } from '../../../../design-system/Badge';
import { Button } from '../../../../design-system/Button';

export default function OwnerProfilePage() {
  const { getToken } = useAuth();
  const { activeRoleKey } = useWorkspace();
  const { isOwner, isStudent } = usePermissions();

  const canAccessOwnerApplication = isOwner || isStudent;

  const requestRole = isOwner
    ? ROLE_KEYS.HOSTEL_OWNER
    : ROLE_KEYS.STUDENT_TENANT;

  const [profile, setProfile] = useState<SanitizedOwnerProfile | null>(null);
  const [onboarding, setOnboarding] =
    useState<OnboardingStateSummary | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Business form state
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');

  // Document state
  const [isAddingDoc, setIsAddingDoc] = useState(false);
  const [newAssetId, setNewAssetId] = useState('');
  const [newDocType, setNewDocType] = useState('Business Registration');
  const [newFilename, setNewFilename] = useState('');

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const token = await getToken();

      if (!token) {
        throw new Error('Authentication session token is required.');
      }

      const [profData, onbData] = await Promise.allSettled([
        ownerApi.getProfile(token, requestRole),
        ownerApi.getOnboardingStatus(token, requestRole),
      ]);

      if (profData.status === 'fulfilled') {
        const p = profData.value;

        setProfile(p);
        setBusinessName(p.businessName || '');
        setPhone(p.contact?.phone || '');
        setAlternatePhone(p.contact?.alternatePhone || '');
        setEmail(p.contact?.email || '');
        setAddress(p.contact?.address || '');
        setCity(p.contact?.city || '');
        setStateName(p.contact?.state || '');
        setPincode(p.contact?.pincode || '');
      } else if (
        profData.reason instanceof ApiError &&
        profData.reason.code === 'OWNER_PROFILE_NOT_FOUND'
      ) {
        setProfile(null);
      } else {
        setError(
          profData.reason instanceof Error
            ? profData.reason.message
            : 'Failed to load owner profile.'
        );
      }

      if (onbData.status === 'fulfilled') {
        setOnboarding(onbData.value);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error loading profile.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [getToken, requestRole]);

  useEffect(() => {
    if (canAccessOwnerApplication) {
      void loadProfile();
    } else {
      setIsLoading(false);
    }
  }, [canAccessOwnerApplication, loadProfile]);

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!businessName.trim() || businessName.trim().length < 2) {
      setError('Business name must be at least 2 characters long.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const token = await getToken();

      if (!token) {
        throw new Error('Authentication session required.');
      }

      const contactPayload = {
        phone: phone.trim() || undefined,
        alternatePhone: alternatePhone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        state: stateName.trim() || undefined,
        pincode: pincode.trim() || undefined,
      };

      if (!profile) {
        const res = await ownerApi.initializeProfile(
          token,
          {
            businessName: businessName.trim(),
            contact: contactPayload,
          },
          requestRole
        );

        setProfile(res.profile);
        setSuccessMessage('Owner application submitted successfully.');
      } else {
        const res = await ownerApi.updateProfile(
          token,
          {
            businessName: businessName.trim(),
            contact: contactPayload,
          },
          requestRole
        );

        setProfile(res.profile);
        setSuccessMessage('Owner application updated successfully.');
      }

      const onb = await ownerApi.getOnboardingStatus(
        token,
        requestRole
      );

      setOnboarding(onb);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to save owner application.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newAssetId.trim()) {
      setError('Asset ID / Cloudinary reference is required.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const token = await getToken();

      if (!token) {
        throw new Error('Authentication session required.');
      }

      // Send only the new document reference.
      // The backend service appends it to existing references.
      const res = await ownerApi.updateProfile(
        token,
        {
          documentRefs: [
            {
              assetId: newAssetId.trim(),
              documentType: newDocType.trim(),
              originalFilename: newFilename.trim() || undefined,
            },
          ],
        },
        requestRole
      );

      setProfile(res.profile);
      setIsAddingDoc(false);
      setNewAssetId('');
      setNewFilename('');

      setSuccessMessage('KYC document reference attached successfully.');

      const onb = await ownerApi.getOnboardingStatus(
        token,
        requestRole
      );

      setOnboarding(onb);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to attach KYC document.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'verified':
        return <Badge variant="forest">Verified Owner</Badge>;

      case 'pending':
        return <Badge variant="lime">Pending Verification</Badge>;

      case 'rejected':
        return (
          <span className="text-xs px-3 py-1 rounded-full uppercase tracking-wider font-semibold bg-rose-100 text-rose-800 border border-rose-300">
            Rejected
          </span>
        );

      case 'unverified':
        return <Badge variant="neutral">Not Verified</Badge>;

      default:
        return <Badge variant="neutral">Application Not Submitted</Badge>;
    }
  };

  return (
    <AppShell>
      <div className="space-y-8 max-w-5xl">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <Badge variant="lime" dot>
                {isOwner ? 'Owner Portal' : 'Owner Application'}
              </Badge>

              <span className="text-xs text-[#5A7184] font-mono">
                Role: {activeRoleKey || 'student_tenant'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F3A] tracking-tight">
              Hostel Owner Profile & KYC
            </h1>

            <p className="mt-1 text-xs sm:text-sm text-[#20344D]">
              {isOwner
                ? 'Manage your business credentials and compliance documents.'
                : 'Submit your hostel owner application for platform verification.'}
            </p>
          </div>

          {isOwner && (
            <Button href="/workspace/properties" variant="secondary" size="sm">
              View Properties
            </Button>
          )}
        </div>

        {/* Alerts */}
        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-sm flex items-start justify-between">
            <div>
              <strong className="font-bold">Error: </strong>
              <span>{error}</span>
            </div>

            <button
              onClick={() => setError(null)}
              className="text-rose-500 hover:text-rose-700 font-bold ml-3"
            >
              ×
            </button>
          </div>
        )}

        {successMessage && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-sm flex items-start justify-between">
            <div>
              <strong className="font-bold">Success: </strong>
              <span>{successMessage}</span>
            </div>

            <button
              onClick={() => setSuccessMessage(null)}
              className="text-emerald-500 hover:text-emerald-700 font-bold ml-3"
            >
              ×
            </button>
          </div>
        )}

        {/* Loading */}
        {isLoading && (
          <Card variant="base" padding="lg">
            <p className="text-sm text-center text-[#5A7184]">
              Loading owner application...
            </p>
          </Card>
        )}

        {/* Unauthorized roles */}
        {!canAccessOwnerApplication && !isLoading && (
          <Card variant="base" padding="lg">
            <div className="text-center py-8">
              <h3 className="text-base font-bold text-[#0B1F3A]">
                Access Restricted
              </h3>

              <p className="text-xs text-[#5A7184] mt-1">
                This page is available to Student applicants and approved Hostel Owners.
              </p>
            </div>
          </Card>
        )}

        {/* Student application and Owner profile */}
        {canAccessOwnerApplication && !isLoading && (
          <>
            {/* Verification summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

              <Card variant="soft" padding="md" rounded="card" className="space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A7184]">
                  Verification Status
                </span>

                <div className="pt-1">
                  {getStatusBadge(
                    onboarding?.verificationStatus ||
                    profile?.verificationStatus
                  )}
                </div>

                <p className="text-xs text-[#20344D]">
                  {isOwner
                    ? 'Your Owner verification status.'
                    : 'Your application will be reviewed by the platform administration team.'}
                </p>
              </Card>

              <Card variant="soft" padding="md" rounded="card" className="space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A7184]">
                  Profile Completeness
                </span>

                <div className="pt-1">
                  <span
                    className={`text-lg font-extrabold ${
                      onboarding?.profileComplete
                        ? 'text-[#1769AA]'
                        : 'text-amber-600'
                    }`}
                  >
                    {onboarding?.profileComplete ? 'Complete' : 'Incomplete'}
                  </span>
                </div>

                <p className="text-xs text-[#20344D]">
                  {onboarding?.profileComplete
                    ? 'Business profile meets initialization requirements.'
                    : 'Please provide your registered business name.'}
                </p>
              </Card>

              <Card variant="soft" padding="md" rounded="card" className="space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A7184]">
                  KYC Documents Attached
                </span>

                <div className="pt-1">
                  <span className="text-2xl font-black text-[#1769AA]">
                    {profile?.documentRefs?.length || 0}
                  </span>

                  <span className="text-xs text-[#5A7184] ml-1.5">
                    documents
                  </span>
                </div>

                <p className="text-xs text-[#20344D]">
                  {profile?.documentRefs?.length
                    ? 'Compliance references on record.'
                    : 'Attach your identity and business documents.'}
                </p>
              </Card>
            </div>

            {/* Pending application notice */}
            {!isOwner && profile?.verificationStatus === 'pending' && (
              <Card variant="soft" padding="md" rounded="card">
                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-[#0B1F3A]">
                    Application Under Review
                  </h3>

                  <p className="text-xs text-[#5A7184]">
                    Your application has been submitted. Owner permissions will
                    be activated only after administrator verification.
                  </p>
                </div>
              </Card>
            )}

            {/* Rejected application notice */}
            {profile?.verificationStatus === 'rejected' && (
              <Card variant="base" padding="md" rounded="card">
                <h3 className="font-bold text-sm text-rose-700">
                  Application Rejected
                </h3>

                <p className="text-xs text-[#5A7184] mt-1">
                  Please review your business details and contact the
                  administration team for clarification before updating your
                  application.
                </p>
              </Card>
            )}

            {/* Business details */}
            <Card variant="base" padding="lg" rounded="card" className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#D8E3EF] pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0B1F3A]">
                    Commercial Business & Contact Details
                  </h2>

                  <p className="text-xs text-[#5A7184] mt-0.5">
                    Provide your registered business and contact information.
                  </p>
                </div>

                {profile && (
                  <span className="text-[11px] text-[#5A7184] font-mono">
                    Profile ID: {profile.id.substring(0, 8)}...
                  </span>
                )}
              </div>

              <form onSubmit={handleSubmitProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                      Registered Business / Enterprise Name <span className="text-rose-500">*</span>
                    </label>

                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={150}
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Sri Balaji Luxury Hostels & PG Services"
                      className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                      Business Phone Number
                    </label>

                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                      Alternate / Manager Contact
                    </label>

                    <input
                      type="tel"
                      value={alternatePhone}
                      onChange={(e) => setAlternatePhone(e.target.value)}
                      placeholder="+919876543211"
                      className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                      Business Email Address
                    </label>

                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="contact@example.com"
                      className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                      Postal Code / PIN
                    </label>

                    <input
                      type="text"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      placeholder="560001"
                      className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                      Registered Business Address
                    </label>

                    <input
                      type="text"
                      maxLength={300}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Door No, Street Name, Landmark"
                      className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                      City
                    </label>

                    <input
                      type="text"
                      maxLength={100}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Bengaluru"
                      className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                      State
                    </label>

                    <input
                      type="text"
                      maxLength={100}
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="Uttar Pradesh"
                      className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3">
                  <Button type="submit" variant="primary" disabled={isSaving}>
                    {isSaving
                      ? 'Saving...'
                      : profile
                        ? 'Save Changes'
                        : 'Submit Owner Application'}
                  </Button>
                </div>
              </form>
            </Card>

            {/* KYC documents */}
            <Card variant="base" padding="lg" rounded="card" className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#D8E3EF] pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0B1F3A]">
                    KYC & Compliance Documents
                  </h2>

                  <p className="text-xs text-[#5A7184] mt-0.5">
                    Business ownership certificates and identification documents.
                  </p>
                </div>

                {!isAddingDoc && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsAddingDoc(true)}
                  >
                    + Attach Document
                  </Button>
                )}
              </div>

              {isAddingDoc && (
                <form
                  onSubmit={handleAddDocument}
                  className="p-4 bg-[#F5F9FD] border border-[#1769AA]/20 rounded-2xl space-y-4"
                >
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#1769AA]">
                    Add New Document Reference
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Document Type
                      </label>

                      <select
                        value={newDocType}
                        onChange={(e) => setNewDocType(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-xl border border-[#D8E3EF] bg-white text-[#0B1F3A]"
                      >
                        <option value="Business Registration">Business Registration</option>
                        <option value="Property Deed / Lease">Property Deed / Lease</option>
                        <option value="Aadhaar / Government ID">Aadhaar / Government ID</option>
                        <option value="Electricity / Utility Bill">Electricity / Utility Bill</option>
                        <option value="Trade License / NOC">Trade License / NOC</option>
                        <option value="Tax Certificate / PAN">Tax Certificate / PAN</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Asset ID / Cloudinary Ref
                      </label>

                      <input
                        type="text"
                        required
                        value={newAssetId}
                        onChange={(e) => setNewAssetId(e.target.value)}
                        placeholder="e.g. kyc_docs/trade_license"
                        className="w-full text-xs px-3 py-2 rounded-xl border border-[#D8E3EF] bg-white text-[#0B1F3A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Original Filename
                      </label>

                      <input
                        type="text"
                        value={newFilename}
                        onChange={(e) => setNewFilename(e.target.value)}
                        placeholder="license_certificate.pdf"
                        className="w-full text-xs px-3 py-2 rounded-xl border border-[#D8E3EF] bg-white text-[#0B1F3A]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingDoc(false)}
                      className="px-3 py-1.5 text-xs text-[#20344D] hover:text-[#0B1F3A]"
                    >
                      Cancel
                    </button>

                    <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
                      {isSaving ? 'Attaching...' : 'Attach Reference'}
                    </Button>
                  </div>
                </form>
              )}

              {profile?.documentRefs && profile.documentRefs.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D8E3EF] text-[#5A7184] font-semibold">
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Asset ID</th>
                        <th className="py-2.5 px-3">Filename</th>
                        <th className="py-2.5 px-3">Uploaded</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#D8E3EF]/60">
                      {profile.documentRefs.map(
                        (doc: OwnerDocumentRef, idx: number) => (
                          <tr key={idx} className="hover:bg-[#F5F9FD]">
                            <td className="py-2.5 px-3 font-bold text-[#0B1F3A]">
                              {doc.documentType}
                            </td>

                            <td className="py-2.5 px-3 font-mono text-[#20344D]">
                              {doc.assetId}
                            </td>

                            <td className="py-2.5 px-3 text-[#5A7184]">
                              {doc.originalFilename || '—'}
                            </td>

                            <td className="py-2.5 px-3 text-[#5A7184]">
                              {formatDate(doc.uploadedAt)}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 text-center bg-[#F5F9FD] rounded-2xl border border-dashed border-[#D8E3EF]">
                  <p className="text-xs text-[#5A7184]">
                    No KYC documents attached yet. Attach your business certificates to facilitate fast listing verification.
                  </p>
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
