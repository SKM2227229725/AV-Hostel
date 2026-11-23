'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { AppShell } from '../../../../../components/shell/AppShell';
import { usePermissions } from '../../../../../hooks/usePermissions';
import { propertyApi } from '../../../../../lib/property-api';
import {
  Property,
  PropertyType,
  GenderCategory,
  PropertyMedia,
  PropertyMediaCategory,
} from '../../../../../types/property';
import { Card } from '../../../../../design-system/Card';
import { Badge } from '../../../../../design-system/Badge';
import { Button } from '../../../../../design-system/Button';

const COMMON_AMENITIES = [
  'Wi-Fi',
  'Air Conditioning',
  'Power Backup',
  'Attached Bathroom',
  'CCTV Surveillance',
  'Laundry Service',
  'Daily Housekeeping',
  'Hot Water / Geyser',
  'Nutritious Meals Included',
  'Study Desk & Chair',
  'Biometric Access',
  'Gym / Recreation Room',
];

export default function EditPropertyPage() {
  const params = useParams();
  const propertyId = Array.isArray(params.propertyId)
    ? params.propertyId[0]
    : (params.propertyId as string);

  const { getToken } = useAuth();
  const { isOwner } = usePermissions();

  const [property, setProperty] = useState<Property | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('hostel');
  const [genderCategory, setGenderCategory] = useState<GenderCategory>('coed');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState<string[]>([]);
  const [newRule, setNewRule] = useState('');
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [customAmenity, setCustomAmenity] = useState('');

  // Media addition state
  const [isAddingMedia, setIsAddingMedia] = useState(false);
  const [mediaAssetId, setMediaAssetId] = useState('');
  const [mediaCategory, setMediaCategory] = useState<PropertyMediaCategory>('image');
  const [mediaCaption, setMediaCaption] = useState('');
  const [isCover, setIsCover] = useState(false);

  const loadProperty = useCallback(async () => {
    if (!propertyId) return;
    setIsLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required.');

      const p = await propertyApi.getProperty(token, propertyId);
      setProperty(p);
      setName(p.name || '');
      setAddress(p.address || '');
      setLocality(p.locality || '');
      setCity(p.city || '');
      setPropertyType(p.propertyType || 'hostel');
      setGenderCategory(p.genderCategory || 'coed');
      setDescription(p.description || '');
      setRules(p.rules || []);
      setSelectedAmenities(p.amenities || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load property.');
    } finally {
      setIsLoading(false);
    }
  }, [propertyId, getToken]);

  useEffect(() => {
    let ignore = false;
    queueMicrotask(() => {
      if (ignore) return;
      if (isOwner && propertyId) {
        void loadProperty();
      } else {
        setIsLoading(false);
      }
    });
    return () => {
      ignore = true;
    };
  }, [isOwner, propertyId, loadProperty]);

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  const handleAddCustomAmenity = (e: React.FormEvent) => {
    e.preventDefault();
    if (customAmenity.trim() && !selectedAmenities.includes(customAmenity.trim())) {
      setSelectedAmenities([...selectedAmenities, customAmenity.trim()]);
      setCustomAmenity('');
    }
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (newRule.trim() && !rules.includes(newRule.trim())) {
      setRules([...rules, newRule.trim()]);
      setNewRule('');
    }
  };

  const handleRemoveRule = (index: number) => {
    setRules(rules.filter((_, idx) => idx !== index));
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !address.trim() || !locality.trim() || !city.trim()) {
      setError('Please fill in all mandatory location and property identity fields.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required.');

      const res = await propertyApi.updateProperty(token, propertyId, {
        name: name.trim(),
        address: address.trim(),
        locality: locality.trim(),
        city: city.trim(),
        propertyType,
        genderCategory,
        description: description.trim() || undefined,
        rules,
        amenities: selectedAmenities,
      });

      setProperty(res.property);
      setSuccessMessage('Property setup updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update property.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaAssetId.trim()) {
      setError('Asset ID / media reference is required.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required.');

      const res = await propertyApi.addMedia(token, propertyId, {
        assetId: mediaAssetId.trim(),
        category: mediaCategory,
        caption: mediaCaption.trim() || undefined,
        isCover,
      });

      setProperty(res.property);
      setIsAddingMedia(false);
      setMediaAssetId('');
      setMediaCaption('');
      setIsCover(false);
      setSuccessMessage('Media reference attached successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to attach media.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveMedia = async (mediaId: string) => {
    if (!confirm('Are you sure you want to remove this media reference?')) return;
    setIsSaving(true);
    setError(null);

    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required.');

      const res = await propertyApi.removeMedia(token, propertyId, mediaId);
      setProperty(res.property);
      setSuccessMessage('Media removed successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove media.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitForVerification = async () => {
    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required.');

      const res = await propertyApi.submitProperty(token, propertyId);
      setProperty(res.property);
      setSuccessMessage('Property submitted for verification review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit property.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-8 max-w-4xl">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <Badge variant="lime" dot>
                Property Setup
              </Badge>
              <span className="text-xs text-[#5A7184] font-mono">
                ID: {propertyId}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F3A] tracking-tight">
              Edit {property?.name || 'Property'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#20344D]">
              Configure property classification, amenities, house rules, and showcase media.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              href={`/workspace/properties/${propertyId}/inventory`}
              variant="primary"
              size="sm"
            >
              📦 Open Inventory Builder
            </Button>
            <Button href="/workspace/properties" variant="secondary" size="sm">
              ← Property List
            </Button>
          </div>
        </div>

        {/* Feedback Banners */}
        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-sm flex items-start justify-between">
            <div>
              <strong className="font-bold">Error: </strong>
              <span>{error}</span>
            </div>
            <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700 font-bold ml-3">
              ✕
            </button>
          </div>
        )}

        {successMessage && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-sm flex items-start justify-between">
            <div>
              <strong className="font-bold">Success: </strong>
              <span>{successMessage}</span>
            </div>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-500 hover:text-emerald-700 font-bold ml-3">
              ✕
            </button>
          </div>
        )}

        {/* Verification Status & Reviewer Feedback */}
        {property?.verificationDecision && property.verificationDecision.reason && (
          <div
            className={`p-4 rounded-2xl text-xs flex items-start gap-3 ${
              property.verificationDecision.decision === 'request_changes'
                ? 'bg-amber-50 border border-amber-200 text-amber-900'
                : 'bg-rose-50 border border-rose-200 text-rose-900'
            }`}
          >
            <span className="font-bold text-sm shrink-0">
              {property.verificationDecision.decision === 'request_changes' ? '⚠️' : '⛔'}
            </span>
            <div>
              <strong className="font-bold block text-sm">
                {property.verificationDecision.decision === 'request_changes'
                  ? 'Verification Changes Requested'
                  : 'Verification Rejected'}
              </strong>
              <p className="mt-1">{property.verificationDecision.reason}</p>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="p-12 text-center text-xs text-[#5A7184]">
            Loading property details...
          </div>
        ) : (
          <form onSubmit={handleSaveProperty} className="space-y-6">
            {/* Identity & Classification */}
            <Card variant="base" padding="lg" rounded="card" className="space-y-5">
              <h2 className="text-base font-bold text-[#0B1F3A] border-b border-[#D8E3EF] pb-3">
                1. Property Identity & Type
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                    Property Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                    Property Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] text-[#0B1F3A]"
                  >
                    <option value="hostel">Hostel</option>
                    <option value="pg">Paying Guest (PG)</option>
                    <option value="apartment">Serviced Apartment</option>
                    <option value="co_living">Co-Living Space</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                    Gender Policy <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={genderCategory}
                    onChange={(e) => setGenderCategory(e.target.value as GenderCategory)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] text-[#0B1F3A]"
                  >
                    <option value="coed">Co-Ed (All Welcome)</option>
                    <option value="boys">Boys Only</option>
                    <option value="girls">Girls Only</option>
                  </select>
                </div>
              </div>
            </Card>

            {/* Location & Address */}
            <Card variant="base" padding="lg" rounded="card" className="space-y-5">
              <h2 className="text-base font-bold text-[#0B1F3A] border-b border-[#D8E3EF] pb-3">
                2. Location & Address Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                    Physical Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={300}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                    Locality / Sector <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                    City <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-sm px-4 py-2.5 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                  />
                </div>
              </div>
            </Card>

            {/* Description, Rules & Amenities */}
            <Card variant="base" padding="lg" rounded="card" className="space-y-5">
              <h2 className="text-base font-bold text-[#0B1F3A] border-b border-[#D8E3EF] pb-3">
                3. Description, Rules & Amenities
              </h2>

              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1.5">
                  About this Property
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-sm p-4 rounded-xl border border-[#D8E3EF] bg-[#F5F9FD] focus:bg-white focus:outline-none focus:border-[#1769AA] text-[#0B1F3A]"
                />
              </div>

              {/* Amenities */}
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-2">
                  Provided Amenities
                </label>
                <div className="flex flex-wrap gap-2">
                  {COMMON_AMENITIES.map((item) => {
                    const isSelected = selectedAmenities.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleAmenity(item)}
                        className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                          isSelected
                            ? 'bg-[#1769AA] text-[#1769AA] border-[#1769AA] font-semibold'
                            : 'bg-white text-[#20344D] border-[#D8E3EF] hover:bg-[#F5F9FD]'
                        }`}
                      >
                        {isSelected ? '✓ ' : '+ '}
                        {item}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 mt-3">
                  <input
                    type="text"
                    placeholder="Add custom amenity..."
                    value={customAmenity}
                    onChange={(e) => setCustomAmenity(e.target.value)}
                    className="text-xs px-3 py-1.5 rounded-xl border border-[#D8E3EF] bg-white text-[#0B1F3A] w-64"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomAmenity}
                    className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#EAF3FB] text-[#1769AA] hover:bg-[#1769AA] hover:text-white transition-colors"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Rules */}
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-2">
                  House Rules
                </label>
                <div className="space-y-2 mb-3">
                  {rules.map((rule, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 bg-[#F5F9FD] rounded-xl border border-[#D8E3EF] text-xs text-[#0B1F3A]"
                    >
                      <span>• {rule}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveRule(idx)}
                        className="text-rose-500 hover:text-rose-700 font-bold px-2"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Add rule..."
                    value={newRule}
                    onChange={(e) => setNewRule(e.target.value)}
                    className="text-xs px-3 py-1.5 rounded-xl border border-[#D8E3EF] bg-white text-[#0B1F3A] flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleAddRule}
                    className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#EAF3FB] text-[#1769AA] hover:bg-[#1769AA] hover:text-white transition-colors"
                  >
                    Add Rule
                  </button>
                </div>
              </div>
            </Card>

            {/* Media & Showcase Photos */}
            <Card variant="base" padding="lg" rounded="card" className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#D8E3EF] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#0B1F3A]">
                    4. Photos & Media Assets
                  </h2>
                  <p className="text-xs text-[#5A7184] mt-0.5">
                    Showcase images displayed on public search cards and details pages.
                  </p>
                </div>
                {!isAddingMedia && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsAddingMedia(true)}
                  >
                    + Add Media Reference
                  </Button>
                )}
              </div>

              {isAddingMedia && (
                <div className="p-4 bg-[#F5F9FD] border border-[#1769AA]/20 rounded-2xl space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#1769AA]">
                    Attach Property Media Asset
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Asset ID / Public ID <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={mediaAssetId}
                        onChange={(e) => setMediaAssetId(e.target.value)}
                        placeholder="e.g. properties/hostel_front_view"
                        className="w-full text-xs px-3 py-2 rounded-xl border border-[#D8E3EF] bg-white text-[#0B1F3A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Caption
                      </label>
                      <input
                        type="text"
                        value={mediaCaption}
                        onChange={(e) => setMediaCaption(e.target.value)}
                        placeholder="e.g. Spacious Double Sharing Room"
                        className="w-full text-xs px-3 py-2 rounded-xl border border-[#D8E3EF] bg-white text-[#0B1F3A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Category
                      </label>
                      <select
                        value={mediaCategory}
                        onChange={(e) => setMediaCategory(e.target.value as PropertyMediaCategory)}
                        className="w-full text-xs px-3 py-2 rounded-xl border border-[#D8E3EF] bg-white text-[#0B1F3A]"
                      >
                        <option value="image">Showcase Image</option>
                        <option value="document">Floor Plan / Document</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2 pt-6">
                      <input
                        type="checkbox"
                        id="isCoverCheckbox"
                        checked={isCover}
                        onChange={(e) => setIsCover(e.target.checked)}
                        className="rounded text-[#1769AA] focus:ring-[#1769AA]"
                      />
                      <label htmlFor="isCoverCheckbox" className="text-xs font-semibold text-[#0B1F3A]">
                        Set as primary cover photo
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingMedia(false)}
                      className="px-3 py-1.5 text-xs text-[#20344D] hover:text-[#0B1F3A]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleAddMedia}
                      className="text-xs font-semibold px-4 py-2 rounded-xl bg-[#1769AA] text-white hover:bg-[#13568C]"
                    >
                      Attach
                    </button>
                  </div>
                </div>
              )}

              {/* Media List */}
              {property?.media && property.media.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {property.media.map((item: PropertyMedia, idx: number) => (
                    <div
                      key={item.id || idx}
                      className="relative p-3 bg-[#F5F9FD] rounded-2xl border border-[#D8E3EF] space-y-2 group"
                    >
                      <div className="w-full h-24 bg-[#D8E3EF]/60 rounded-xl flex items-center justify-center text-xl">
                        🖼️
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-[#0B1F3A] truncate block">
                          {item.caption || item.assetId}
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          {item.isCover && (
                            <span className="text-[10px] bg-[#1769AA] text-[#1769AA] px-1.5 py-0.2 rounded font-semibold">
                              Cover
                            </span>
                          )}
                          <span className="text-[10px] text-[#5A7184] capitalize">
                            {item.category}
                          </span>
                        </div>
                      </div>

                      {item.id && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMedia(item.id!)}
                          className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold block pt-1"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center bg-[#F5F9FD] rounded-2xl border border-dashed border-[#D8E3EF]">
                  <p className="text-xs text-[#5A7184]">
                    No media attached yet. Add photos to attract prospective residents.
                  </p>
                </div>
              )}
            </Card>

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#D8E3EF]">
              <div className="flex items-center gap-2">
                {property && property.verificationStatus === 'unverified' && (
                  <button
                    type="button"
                    onClick={handleSubmitForVerification}
                    disabled={isSaving}
                    className="text-xs font-semibold px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                  >
                    Submit for Verification
                  </button>
                )}
                {property && property.verificationStatus === 'changes_requested' && (
                  <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-300 px-3 py-1.5 rounded-full">
                    Changes requested: Save your changes below to update the property for platform re-evaluation.
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <Button href="/workspace/properties" variant="secondary" size="md">
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md" disabled={isSaving}>
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
