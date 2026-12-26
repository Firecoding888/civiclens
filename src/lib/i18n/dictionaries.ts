import type { Locale } from './config';

export interface PreviewRouteCopy {
  badge: string;
  title: string;
  summary: string;
}

export interface Dictionary {
  nav: {
    map: string;
    dashboard: string;
    reportIssue: string;
    moderator: string;
    designSystem: string;
    signIn: string;
    returnHome: string;
    openMenu: string;
    closeMenu: string;
    skipToContent: string;
    languageGroupLabel: string;
    brandWordmark: string;
  };
  hero: {
    eyebrow: string;
    h1: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    convergenceBadge: string;
    convergenceTitle: string;
    convergenceLocation: string;
    incomingLabel: string;
    canonicalLabel: string;
    inspectTimeline: string;
  };
  impact: {
    heading: string;
    subheading: string;
    canonicalIssues: string;
    totalEvidenceReports: string;
    noiseReduction: string;
    activeWards: string;
    errorMessage: string;
    retryCta: string;
  };
  steps: {
    heading: string;
    subheading: string;
    step1Title: string;
    step1Description: string;
    step2Title: string;
    step2Description: string;
    step3Title: string;
    step3Description: string;
  };
  samples: {
    heading: string;
    subheading: string;
    viewTimeline: string;
    emptyHeading: string;
    emptyBody: string;
    evidenceLabel: string;
    confirmLabel: string;
  };
  categories: {
    pothole: string;
    garbage: string;
    water_leakage: string;
    streetlight: string;
    drainage: string;
  };
  statuses: {
    reported: string;
    in_progress: string;
    needs_review: string;
    reopened: string;
    resolved: string;
  };
  reportLabels: {
    photo: string;
    voiceNote: string;
    description: string;
    locationPin: string;
    hideNamePublicly: string;
    submitReport: string;
    category: string;
    severity: string;
  };
  footer: {
    tagline: string;
    primaryCta: string;
    secondaryCta: string;
    localDemoMode: string;
    navigationHeading: string;
    copyright: string;
  };
  previews: {
    upcomingBadgeTemplate: string;
    openDesignSystem: string;
    map: PreviewRouteCopy;
    dashboard: PreviewRouteCopy;
    report: PreviewRouteCopy;
    issueDetail: PreviewRouteCopy;
    moderator: PreviewRouteCopy;
    signIn: PreviewRouteCopy;
  };
  designSystem: {
    heading: string;
    subheading: string;
    colorsHeading: string;
    typographyHeading: string;
    matraCheckLabel: string;
    matraCheckNote: string;
    primitivesHeading: string;
    badgesHeading: string;
    modalSectionHeading: string;
    modalOpenButton: string;
    modalCloseButton: string;
    modalTitle: string;
    modalDescription: string;
    scrollableTableHeading: string;
    scrollableTableLabel: string;
  };
  auth: {
    signInTitle: string;
    signInSubtitle: string;
    tabSignIn: string;
    tabSignUp: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    confirmCodeLabel: string;
    confirmCodePlaceholder: string;
    signInButton: string;
    signUpButton: string;
    confirmButton: string;
    backToSignIn: string;
    confirmHeading: string;
    confirmSubheading: string;
    localAuthNotice: string;
    cognitoUnavailableNotice: string;
    personasHeading: string;
    personasBadge: string;
    personasSubheading: string;
    demoPersonaTag: string;
    accountMenuLabel: string;
    goToWorkspace: string;
    signOut: string;
    signingOut: string;
    hideNamePublicly: string;
    hideNameDescription: string;
    publicLabelPreview: string;
    verifiedResident: string;
    privacySaved: string;
    privacyError: string;
    genericError: string;
    redirectingNotice: string;
    signedInNotice: string;
    signUpSuccessNotice: string;
    roles: {
      residents: string;
      moderators: string;
      analysts: string;
    };
  };
  dashboard: {
    pageTitle: string;
    welcomeHeadingTemplate: string;
    welcomeSubtitle: string;
    reportIssueCta: string;
    kpis: {
      submitted: string;
      submittedHint: string;
      submittedTooltip: string;
      linkedConfirmed: string;
      linkedConfirmedHint: string;
      linkedConfirmedTooltip: string;
      inProgress: string;
      inProgressHint: string;
      inProgressTooltip: string;
      resolved: string;
      resolvedHint: string;
      resolvedTooltip: string;
    };
    impact: {
      heading: string;
      description: string;
      scopeNote: string;
      canonicalIssuesLabel: string;
      canonicalIssuesHint: string;
      canonicalIssuesTooltip: string;
      clusterEvidenceLabel: string;
      clusterEvidenceHint: string;
      clusterEvidenceTooltip: string;
      duplicatesConsolidatedLabel: string;
      duplicatesConsolidatedHint: string;
      duplicatesConsolidatedTooltip: string;
      noiseReductionLabel: string;
      noiseReductionHint: string;
      noiseReductionTooltip: string;
      confirmationsLabel: string;
    };
    tabs: {
      myReports: string;
      followedIssues: string;
    };
    filters: {
      searchPlaceholder: string;
      searchLabel: string;
      categoryLabel: string;
      allCategories: string;
      statusLabel: string;
      allStatuses: string;
      jurisdictionLabel: string;
      allJurisdictions: string;
      sortLabel: string;
      sortUpdatedDesc: string;
      sortUpdatedAsc: string;
      sortSeverityDesc: string;
      sortEvidenceDesc: string;
      sortStatusAsc: string;
      resetFilters: string;
      showingCountTemplate: string;
    };
    columns: {
      issue: string;
      category: string;
      status: string;
      severity: string;
      counts: string;
      jurisdiction: string;
      updatedIst: string;
      timeline: string;
      severityTemplate: string;
      evidenceShort: string;
      confirmShort: string;
      myReportsShort: string;
      viewTimeline: string;
    };
    activity: {
      heading: string;
      subheading: string;
      emptyHeading: string;
      emptyBody: string;
      inspectIssue: string;
    };
    empty: {
      myReportsHeading: string;
      myReportsBody: string;
      followedHeading: string;
      followedBody: string;
      filteredHeading: string;
      filteredBody: string;
      reportFirstCta: string;
      exploreMapCta: string;
    };
    error: {
      heading: string;
      body: string;
      retryCta: string;
      returnHomeCta: string;
    };
    loading: {
      label: string;
    };
  };
  map: {
    title: string;
    subtitle: string;
    loadingCanvas: string;
    tileErrorBanner: string;
    fallbackNotice: string;
    openAnalytics: string;
    closeAnalytics: string;
    analyticsTitle: string;
    analyticsSubtitle: string;
    heatmapLabel: string;
    heatmapDescription: string;
    heatmapOn: string;
    heatmapOff: string;
    filtersButton: string;
    filtersTitle: string;
    applyFilters: string;
    localityPlaceholder: string;
    localityLabel: string;
    clearLocalitySearch: string;
    noLocalitiesMatch: string;
    categoryLabel: string;
    allCategories: string;
    severityLabel: string;
    severityAll: string;
    severity3Plus: string;
    severity4Plus: string;
    severity5: string;
    statusLabel: string;
    allStatuses: string;
    jurisdictionLabel: string;
    allJurisdictions: string;
    resetFilters: string;
    showingCountTemplate: string;
    activeFiltersTemplate: string;
    closePreview: string;
    advisoryRoutingLabel: string;
    advisoryRoutingNote: string;
    targetSlaTemplate: string;
    evidenceCountLabel: string;
    confirmCountLabel: string;
    updatedIstLabel: string;
    viewTimelineCta: string;
    severityBadgeTemplate: string;
    noPreviewAsset: string;
    noiseReductionHeading: string;
    noiseReductionSubtitle: string;
    duplicatesConsolidatedLabel: string;
    mergedExcludedTemplate: string;
    openIssuesLabel: string;
    closedIssuesLabel: string;
    slaAgingHeading: string;
    slaAgingSubheading: string;
    categoryBreakdownHeading: string;
    agencyBreakdownHeading: string;
    hotspotsHeading: string;
    hotspotsSubheading: string;
    flyToHotspotAria: string;
    emptyHotspots: string;
    emptyFilteredHeading: string;
    emptyFilteredBody: string;
    hotspotMetricsTemplate: string;
    panelHeading: string;
    panelScopeLabel: string;
    backToOverview: string;
    severityDistributionHeading: string;
    issuesFeedHeading: string;
    centerOnMap: string;
    resetView: string;
    heatmapToggle: string;
    inspectPanelCta: string;
    slaBuckets: {
      lt24h: string;
      d1_3: string;
      d3_7: string;
      gt7d: string;
    };
  };
  reportWizard: {
    pageTitle: string;
    pageSubtitle: string;
    railHeading: string;
    railChecklist1: string;
    railChecklist2: string;
    railChecklist3: string;
    railPrivacyNote: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    back: string;
    next: string;
    stepOfTemplate: string;
    photoHeading: string;
    photoHint: string;
    photoDropLabel: string;
    photoReplace: string;
    photoRemove: string;
    photoCompressedTemplate: string;
    photoInvalidType: string;
    photoTooLarge: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    voiceHeading: string;
    voiceHint: string;
    languageAuto: string;
    languageHindi: string;
    languageEnglish: string;
    recordStart: string;
    recordStop: string;
    recordingLabel: string;
    uploadAudioFallback: string;
    audioRemove: string;
    audioTooLarge: string;
    audioInvalidType: string;
    audioUnsupported: string;
    locationHeading: string;
    useMyLocation: string;
    locatingLabel: string;
    gpsFallbackNotice: string;
    localitySearchPlaceholder: string;
    webglFallbackNotice: string;
    manualLatLabel: string;
    manualLngLabel: string;
    jurisdictionPreviewTemplate: string;
    analyzeCta: string;
    transcribeFirstCta: string;
    statusUploading: string;
    statusTranscribing: string;
    statusTranscriptReady: string;
    statusAnalyzing: string;
    statusReady: string;
    statusFailed: string;
    retryCta: string;
    transcriptGateHeading: string;
    transcriptGateHint: string;
    detectedLanguageTemplate: string;
    reanalyzeCta: string;
    mismatchBannerTitle: string;
    mismatchBannerBody: string;
    editableFieldsHeading: string;
    titleEnLabel: string;
    summaryEnLabel: string;
    originalLanguageLabel: string;
    agencyLabel: string;
    advisoryInsightsHeading: string;
    subcategoryLabel: string;
    urgencyRationaleLabel: string;
    landmarksLabel: string;
    actionabilityLabel: string;
    consistencyLabel: string;
    actionabilityValues: {
      actionable: string;
      needs_clarification: string;
      non_actionable: string;
    };
    provenanceVerified: string;
    provenanceDemoFallback: string;
    confidenceTemplate: string;
    whyButton: string;
    provenanceTitle: string;
    modelIdLabel: string;
    promptVersionLabel: string;
    modeLabel: string;
    factorsLabel: string;
    humanEditedLabel: string;
    noHumanEdits: string;
    reviewSummaryHeading: string;
    privacyHeading: string;
    hideNameHint: string;
    publicPreviewLabel: string;
    verifiedResidentLabel: string;
    submitCta: string;
    submittingLabel: string;
    successHeading: string;
    successBody: string;
    viewIssueTimelineCta: string;
    goToDashboardCta: string;
    reportAnotherCta: string;
    dupCheckingLabel: string;
    dupCheckUnavailable: string;
    dupPromptHeading: string;
    dupPromptSubheading: string;
    dupAutoLinkNoticeTitle: string;
    dupAutoLinkNoticeBody: string;
    dupDistanceTemplate: string;
    dupMatchScoreTemplate: string;
    dupFactorSameCategory: string;
    dupFactorTextMatchTemplate: string;
    dupFactorGeoFallback: string;
    dupConfirmAttachCta: string;
    dupSubmitSeparateCta: string;
    dupAutoLinkedSuccessHeading: string;
    dupAutoLinkedSuccessBody: string;
    dupAttachedSuccessHeading: string;
    dupUndoPrompt: string;
    dupUndoingLabel: string;
    dupUndoSuccess: string;
  };
  issueTimeline: {
    canonicalIdLabel: string;
    advisoryRoutingLabel: string;
    targetSlaTemplate: string;
    evidenceCountLabel: string;
    confirmCountLabel: string;
    uniqueReportersLabel: string;
    priorityIndexLabel: string;
    viewOnMapCta: string;
    open311Open: string;
    open311Closed: string;
    statusMerged: string;
    statusRejected: string;
    severityTemplate: string;
    updatedIstLabel: string;
    backToMapLabel: string;
    mergedBannerTitle: string;
    mergedBannerBody: string;
    mergedBannerCta: string;
    filtersHeading: string;
    filterAll: string;
    filterEvidence: string;
    filterAi: string;
    filterAccountability: string;
    sortOldest: string;
    sortNewest: string;
    emptyFilteredHeading: string;
    emptyFilteredBody: string;
    resetFilterCta: string;
    emptyTimelineHeading: string;
    emptyTimelineBody: string;
    originalToggleLabel: string;
    normalizedToggleLabel: string;
    sideBySideHint: string;
    photoAttachedBadge: string;
    audioTranscriptLabel: string;
    reopenedHighlightBadge: string;
    aiDecisionLabel: string;
    humanReviewedBadge: string;
    overrideNoteLabel: string;
    statusTransitionTemplate: string;
    evidenceSummaryLabel: string;
    linkedMediaHeading: string;
    confirmFollowCta: string;
    followingUnfollowCta: string;
    confirmingLabel: string;
    signInToConfirmCta: string;
    confirmSuccessToast: string;
    unconfirmSuccessToast: string;
    confirmErrorToast: string;
    confirmUnavailableMerged: string;
    resolutionProofHeading: string;
    resolutionNoteLabel: string;
    resolvedAtLabel: string;
    resolutionVerifiedRoleLabel: string;
    timelineCardHeading: string;
    evidenceGalleryHeadingTemplate: string;
    issueDetailsHeading: string;
    photoPreviewTitle: string;
    noPublicPhotosNote: string;
    reopenButtonCta: string;
    reopenDialogTitle: string;
    reopenDialogDescription: string;
    reopenNoteLabel: string;
    reopenNotePlaceholder: string;
    reopenNoteHint: string;
    reopenPhotoLabel: string;
    reopenPhotoHint: string;
    reopenPhotoRemove: string;
    reopenPhotoReadyTemplate: string;
    reopenSubmitCta: string;
    reopenSubmittingLabel: string;
    reopenCancelCta: string;
    reopenSuccessToast: string;
    reopenConflictToast: string;
    reopenForbiddenNotice: string;
    reopenSignInPrompt: string;
    reopenNoteError: string;
    reopenPhotoError: string;
    notFoundHeading: string;
    notFoundBody: string;
    notFoundCta: string;
    errorHeading: string;
    errorBody: string;
    retryCta: string;
    loadingLabel: string;
  };
  moderator: {
    pageTitle: string;
    roleBadge: string;
    subtitle: string;
    refreshButton: string;
    refreshingLabel: string;
    errorHeading: string;
    errorBody: string;
    retryCta: string;
    conflictToast: string;
    accessDeniedBadge: string;
    accessDeniedTitle: string;
    accessDeniedBody: string;
    backToDashboardCta: string;
    openMapCta: string;
    kpis: {
      needsVerification: string;
      needsVerificationHint: string;
      needsVerificationTooltip: string;
      duplicateReview: string;
      duplicateReviewHint: string;
      duplicateReviewTooltip: string;
      reopened: string;
      reopenedHint: string;
      reopenedTooltip: string;
      highSeverity: string;
      highSeverityHint: string;
      highSeverityTooltip: string;
    };
    tabs: {
      needsVerification: string;
      duplicateReview: string;
      reopened: string;
      highSeverity: string;
      mergedHistory: string;
    };
    filters: {
      searchLabel: string;
      searchPlaceholder: string;
      categoryLabel: string;
      allCategories: string;
      jurisdictionLabel: string;
      allJurisdictions: string;
      resetFilters: string;
      showingTemplate: string;
    };
    actions: {
      reviewIssue: string;
      openTimeline: string;
      merge: string;
      dismiss: string;
      dismissing: string;
      unmerge: string;
      split: string;
      verify: string;
      verifying: string;
      reject: string;
      rejecting: string;
      saveOverride: string;
      savingOverride: string;
      updateStage: string;
      updatingStage: string;
      cancel: string;
      confirm: string;
      inspect: string;
      submitting: string;
    };
    statuses: {
      reported: string;
      needs_review: string;
      in_progress: string;
      reopened: string;
      resolved: string;
      merged: string;
      rejected: string;
    };
    open311: {
      open: string;
      closed: string;
    };
    counts: {
      evidenceLabel: string;
      confirmLabel: string;
      uniqueReportersLabel: string;
      severityTemplate: string;
      versionTemplate: string;
    };
    duplicate: {
      distanceTemplate: string;
      similarityTemplate: string;
      combinedScoreTemplate: string;
      sameCategoryBadge: string;
      differentCategoryBadge: string;
      sourceLabel: string;
      targetLabel: string;
      swapDirection: string;
      emptyHeading: string;
      emptyBody: string;
      dismissSuccessToast: string;
      dismissErrorToast: string;
      summaryLabel: string;
      spotlightHeading: string;
      spotlightMatchTemplate: string;
      spotlightMergeCta: string;
      spotlightPagerTemplate: string;
      spotlightPrevLabel: string;
      spotlightNextLabel: string;
      spotlightPinButton: string;
      spotlightPinnedBadge: string;
      spotlightSourceShort: string;
      spotlightTargetShort: string;
      spotlightEmptyHeading: string;
      spotlightEmptyBody: string;
    };
    mergeDialog: {
      title: string;
      description: string;
      directionLabel: string;
      sourceBadge: string;
      targetBadge: string;
      nonDestructiveNote: string;
      reasonLabel: string;
      reasonPlaceholder: string;
      reasonHint: string;
      charCountTemplate: string;
      submitCta: string;
      successToast: string;
      errorFallback: string;
      invalidTargetError: string;
    };
    unmergeDialog: {
      title: string;
      description: string;
      snapshotHeading: string;
      sourceToTargetLabel: string;
      movedEvidenceCountTemplate: string;
      previousSourceStatusLabel: string;
      confirmDeltaLabel: string;
      reasonLabel: string;
      reasonPlaceholder: string;
      reasonHint: string;
      charCountTemplate: string;
      submitCta: string;
      successToast: string;
      errorFallback: string;
    };
    splitDialog: {
      title: string;
      description: string;
      checklistHeading: string;
      checklistHint: string;
      selectedCountTemplate: string;
      remainingCountTemplate: string;
      keepAtLeastOneWarning: string;
      selectAtLeastOneWarning: string;
      newIssueTitleLabel: string;
      newIssueTitlePlaceholder: string;
      newIssueTitleHint: string;
      reasonLabel: string;
      reasonPlaceholder: string;
      reasonHint: string;
      charCountTemplate: string;
      submitCta: string;
      successToast: string;
      errorFallback: string;
    };
    triageSheet: {
      title: string;
      subtitle: string;
      provenanceHeading: string;
      noProvenanceNote: string;
      quickActionsHeading: string;
      splitHintDisabled: string;
      rejectPanelHeading: string;
      rejectReasonLabel: string;
      rejectReasonPlaceholder: string;
      rejectReasonHint: string;
      verifySuccessToast: string;
      rejectSuccessToast: string;
      overrideHeading: string;
      overrideAuditNote: string;
      overrideCategoryLabel: string;
      overrideSeverityLabel: string;
      overrideNoteLabel: string;
      overrideNotePlaceholder: string;
      overrideNoteHint: string;
      overrideSuccessToast: string;
      stageHeading: string;
      nextStatusLabel: string;
      statusNoteLabel: string;
      statusNotePlaceholder: string;
      statusNoteHint: string;
      noTransitionsAvailable: string;
      stageSuccessToast: string;
      actionErrorFallback: string;
      evidencePreviewHeading: string;
      privatePhotoLabel: string;
    };
    closingPhoto: {
      attachLabel: string;
      attachHint: string;
      checkingLabel: string;
      uploadingLabel: string;
      consistentTitle: string;
      consistentSubtitle: string;
      warningTitle: string;
      warningSubtitle: string;
      removePhoto: string;
      uploadError: string;
      checkError: string;
      readyTemplate: string;
      flags: {
        blank_or_dark: string;
        recycled_or_duplicate: string;
        location_mismatch: string;
        category_mismatch: string;
        low_clarity: string;
      };
    };
    mergedHistory: {
      activeBadge: string;
      reversedBadge: string;
      movedEvidenceTemplate: string;
      confirmDeltaTemplate: string;
      previousStatusTemplate: string;
      mergedByTemplate: string;
      reversedByTemplate: string;
      reasonLabel: string;
      emptyHeading: string;
      emptyBody: string;
    };
    emptyStates: {
      needsVerificationHeading: string;
      needsVerificationBody: string;
      reopenedHeading: string;
      reopenedBody: string;
      highSeverityHeading: string;
      highSeverityBody: string;
      filteredHeading: string;
      filteredBody: string;
    };
    issueMeta: {
      reopenedBadge: string;
      highSeverityBadge: string;
      mergedIntoTemplate: string;
    };
  };
}

export const dictionaries: Record<Locale, Dictionary> = {
  en: {
    nav: {
      map: 'Map',
      dashboard: 'Dashboard',
      reportIssue: 'Report Issue',
      moderator: 'Moderator',
      designSystem: 'Design System',
      signIn: 'Sign In',
      returnHome: 'Return to Home',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
      skipToContent: 'Skip to main content',
      languageGroupLabel: 'Interface language',
      brandWordmark: 'CivicLens',
    },
    hero: {
      eyebrow: 'Delhi NCR · Evidence-to-Accountability',
      h1: 'Every report strengthens one verified civic record.',
      subtitle:
        'Report Delhi NCR infrastructure issues by photo, voice, or text. CivicLens connects duplicate submissions into a single, trackable Evidence-to-Accountability timeline.',
      primaryCta: 'Explore Intelligence Map',
      secondaryCta: 'Sign In / Report Issue',
      convergenceBadge: '3 linked reports → 1 canonical issue',
      convergenceTitle: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
      convergenceLocation: 'Connaught Place · NDMC',
      incomingLabel: 'Incoming Resident Evidence',
      canonicalLabel: 'Canonical Issue Record',
      inspectTimeline: 'Inspect Issue Timeline',
    },
    impact: {
      heading: 'Live Evidence Convergence Impact',
      subheading: 'Computed directly from the repository adapter layer using Delhi NCR sample fixtures.',
      canonicalIssues: 'Canonical Issues',
      totalEvidenceReports: 'Total Evidence Reports',
      noiseReduction: 'Duplicate Noise Reduced',
      activeWards: 'Active Delhi NCR Wards',
      errorMessage:
        'Unable to load live impact stats from the repository adapter. Retry Impact Stats or verify DATA_SOURCE configuration in your environment.',
      retryCta: 'Retry Impact Stats',
    },
    steps: {
      heading: 'How Evidence-to-Accountability Works',
      subheading: 'Three structured steps turn scattered resident reports into auditable civic action.',
      step1Title: '1. Capture Evidence',
      step1Description:
        'Residents submit photo, voice, or text reports in English, Hindi, or Hinglish with a pinned Delhi NCR location.',
      step2Title: '2. AI Deduplicates & Links',
      step2Description:
        'Geospatial proximity and multilingual semantic similarity connect repeat reports to one canonical civic issue.',
      step3Title: '3. Public Accountability Timeline',
      step3Description:
        'Every linked report, confirmation, and status transition appears on a transparent timeline visible to residents and moderators.',
    },
    samples: {
      heading: 'Sample Delhi NCR Canonical Issues',
      subheading: 'Authentic resident report records preserved in their original language with transparent counts.',
      viewTimeline: 'View Evidence Timeline',
      emptyHeading: 'No sample issues available yet',
      emptyBody:
        'Local demo fixtures have not loaded for this filter. Reset the active filter or explore active issues on the Civic Intelligence Map.',
      evidenceLabel: 'Evidence reports',
      confirmLabel: 'Confirmations',
    },
    categories: {
      pothole: 'Pothole',
      garbage: 'Garbage',
      water_leakage: 'Water Leakage',
      streetlight: 'Streetlight',
      drainage: 'Drainage',
    },
    statuses: {
      reported: 'Reported',
      in_progress: 'In Progress',
      needs_review: 'Needs Review',
      reopened: 'Reopened',
      resolved: 'Resolved',
    },
    reportLabels: {
      photo: 'Photo',
      voiceNote: 'Voice Note',
      description: 'Description',
      locationPin: 'Location Pin',
      hideNamePublicly: 'Hide Name Publicly',
      submitReport: 'Submit Report',
      category: 'Category',
      severity: 'Severity',
    },
    footer: {
      tagline: 'Evidence-to-Accountability civic intelligence for Delhi NCR.',
      primaryCta: 'Open Civic Map',
      secondaryCta: 'Preview Design System',
      localDemoMode: 'Local Demo Mode',
      navigationHeading: 'Explore CivicLens',
      copyright: 'CivicLens · AWS Amplify Your Ideas Hackathon Prototype',
    },
    previews: {
      upcomingBadgeTemplate: 'Phase {phase} Preview',
      openDesignSystem: 'Open Design System',
      map: {
        badge: 'Phase 5 Preview',
        title: 'Civic Intelligence Map',
        summary:
          'Interactive MapLibre geospatial explorer with clustered Delhi NCR issues, category filters, and an integrated civic analyst drawer.',
      },
      dashboard: {
        badge: 'Phase 4 Preview',
        title: 'Resident Dashboard',
        summary:
          'Personal civic accountability workspace showing submitted evidence, linked canonical issues, status updates, and resolution timelines.',
      },
      report: {
        badge: 'Phase 6 Preview',
        title: 'AI Reporting Assistant',
        summary:
          'Guided photo, Hindi/English voice note, and text submission flow with automated classification, duplicate detection, and privacy controls.',
      },
      issueDetail: {
        badge: 'Phase 8 Preview',
        title: 'Canonical Issue Timeline',
        summary:
          'Complete Evidence-to-Accountability record listing linked resident reports, +1 confirmations, jurisdiction context, and audit history.',
      },
      moderator: {
        badge: 'Phase 9 Preview',
        title: 'Moderator Triage Queue',
        summary:
          'Review borderline duplicate clusters, merge or split canonical issues, verify evidence, and record auditable status transitions.',
      },
      signIn: {
        badge: 'Phase 3 Preview',
        title: 'Sign In & Access Roles',
        summary:
          'Cognito-backed authentication and role-based access for residents, moderators, and civic analysts across Delhi NCR.',
      },
    },
    designSystem: {
      heading: 'CivicLens Design System Sandbox',
      subheading:
        'Live visual verification of OKLCH palette tokens, typography scale, Devanagari matra protection, Radix primitives, and nested scroll locks.',
      colorsHeading: 'OKLCH Color Palette & Semantic Tokens',
      typographyHeading: '4-Size / 2-Weight Typography Scale',
      matraCheckLabel: 'Devanagari Matra Clipping Check',
      matraCheckNote:
        'Verify upper and lower vowel marks never clip inside buttons, badges, inputs, or wrapped display headlines (line-height >= 1.5).',
      primitivesHeading: 'Radix-Based shadcn/ui Primitives',
      badgesHeading: 'Semantic Status & Fallback Pills',
      modalSectionHeading: 'Ref-Counted Modal Scroll Lock Test',
      modalOpenButton: 'Open Preview Modal',
      modalCloseButton: 'Close Preview Modal',
      modalTitle: 'Nested Scroll & Modal Lock Check',
      modalDescription:
        'Opening this dialog increments the ref-counted lock and pauses background Lenis scrolling while preserving native inner scrolling.',
      scrollableTableHeading: 'Bounded Native-Scroll Table',
      scrollableTableLabel: 'Scrollable sample issue records (data-lenis-prevent)',
    },
    auth: {
      signInTitle: 'Sign in to CivicLens',
      signInSubtitle:
        'Access your Delhi NCR civic accountability workspace, submit evidence, and control public attribution.',
      tabSignIn: 'Sign In',
      tabSignUp: 'Sign Up',
      emailLabel: 'Email address',
      emailPlaceholder: 'resident@example.com',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      fullNameLabel: 'Full name',
      fullNamePlaceholder: 'e.g. Aarav Mehta',
      confirmCodeLabel: 'Verification code',
      confirmCodePlaceholder: 'Enter 6-digit code',
      signInButton: 'Sign In',
      signUpButton: 'Create Resident Account',
      confirmButton: 'Verify Email',
      backToSignIn: 'Back to Sign In',
      confirmHeading: 'Confirm your email',
      confirmSubheading:
        'Enter the 6-digit verification code sent to your email address to activate your resident account.',
      localAuthNotice:
        'Email and password authentication runs via AWS Cognito when AUTH_MODE=cognito. In Local Demo Mode, use a one-click demo persona card on the right.',
      cognitoUnavailableNotice:
        'Cognito configuration is currently unavailable on this server. Generate amplify_outputs.json or check deployment environment variables.',
      personasHeading: 'One-Click Demo Personas',
      personasBadge: 'Local Demo Only',
      personasSubheading:
        'Explore each CivicLens role immediately with seeded Delhi NCR records. Completely disabled when Cognito auth is active.',
      demoPersonaTag: 'Demo Persona',
      accountMenuLabel: 'Account and privacy menu',
      goToWorkspace: 'Open Workspace',
      signOut: 'Sign Out',
      signingOut: 'Signing out...',
      hideNamePublicly: 'Hide Name Publicly',
      hideNameDescription:
        'Masks your name on public issue pages and timelines while keeping accountability records verified.',
      publicLabelPreview: 'Public attribution',
      verifiedResident: 'Verified Resident',
      privacySaved: 'Public name visibility preference updated.',
      privacyError: 'Unable to update privacy preference. Please try again.',
      genericError: 'Unable to complete sign-in. Please verify your details and try again.',
      redirectingNotice: 'Redirecting to your workspace...',
      signedInNotice: 'Signed in successfully.',
      signUpSuccessNotice: 'Email verified. You can now sign in with your credentials.',
      roles: {
        residents: 'Resident',
        moderators: 'Moderator',
        analysts: 'Analyst',
      },
    },
    dashboard: {
      pageTitle: 'Resident Dashboard',
      welcomeHeadingTemplate: 'Welcome back, {name}',
      welcomeSubtitle:
        'Track how your submitted reports and confirmations strengthen verified canonical civic records across Delhi NCR.',
      reportIssueCta: 'Report Issue',
      kpis: {
        submitted: 'Submitted',
        submittedHint: 'Your own submitted reports',
        submittedTooltip:
          'Every individual report you filed, including multiple submissions inside the same canonical issue.',
        linkedConfirmed: 'Linked / Confirmed',
        linkedConfirmedHint: 'Unique canonical issues you confirmed',
        linkedConfirmedTooltip:
          'Distinct canonical issues where you added a +1 confirm/follow action. May differ from Canonical Issues Linked below, which counts only clusters containing a report you filed.',
        inProgress: 'In Progress',
        inProgressHint: 'Across your reported & confirmed issues',
        inProgressTooltip:
          'Unique issues currently in progress across the union of issues you reported and issues you confirmed.',
        resolved: 'Resolved',
        resolvedHint: 'Across your reported & confirmed issues',
        resolvedTooltip:
          'Unique issues verified as resolved across the union of issues you reported and issues you confirmed.',
      },
      impact: {
        heading: 'Your Civic Impact & Noise Reduction',
        description:
          'Every linked submission reinforces one canonical record so civic teams resolve root issues instead of triaging duplicates.',
        scopeNote:
          'Scoped strictly to canonical clusters linked to your submitted reports — includes other residents’ corroborating reports inside those clusters, not citywide Delhi NCR totals.',
        canonicalIssuesLabel: 'Canonical Issues Linked',
        canonicalIssuesHint: 'Clusters with your reports',
        canonicalIssuesTooltip:
          'Distinct canonical issues containing at least one report filed by you (may be lower than Submitted if you filed multiple reports on one issue, and distinct from Linked / Confirmed).',
        clusterEvidenceLabel: 'Cluster Evidence',
        clusterEvidenceHint: 'Yours + others in those clusters',
        clusterEvidenceTooltip:
          'Total evidence reports inside your linked canonical clusters — includes your own submissions plus corroborating reports filed by other residents.',
        duplicatesConsolidatedLabel: 'Duplicates Consolidated',
        duplicatesConsolidatedHint: 'Extra reports merged into clusters',
        duplicatesConsolidatedTooltip:
          'Cluster Evidence minus Canonical Issues Linked — duplicate or corroborating reports folded into existing canonical issues.',
        noiseReductionLabel: 'Noise Reduction',
        noiseReductionHint: 'Your clusters only (not citywide)',
        noiseReductionTooltip:
          'Share of reports consolidated inside clusters linked to your submissions (Duplicates ÷ Cluster Evidence). Can differ from the Delhi NCR-wide landing metric.',
        confirmationsLabel: 'Confirmations Added',
      },
      tabs: {
        myReports: 'My Reports',
        followedIssues: 'Followed / Confirmed Issues',
      },
      filters: {
        searchPlaceholder: 'Search title, area, ward, or ID...',
        searchLabel: 'Search issues',
        categoryLabel: 'Category',
        allCategories: 'All Categories',
        statusLabel: 'Status',
        allStatuses: 'All Statuses',
        jurisdictionLabel: 'Jurisdiction',
        allJurisdictions: 'All Jurisdictions',
        sortLabel: 'Sort by',
        sortUpdatedDesc: 'Updated IST (Newest)',
        sortUpdatedAsc: 'Updated IST (Oldest)',
        sortSeverityDesc: 'Severity (5–1)',
        sortEvidenceDesc: 'Evidence Count',
        sortStatusAsc: 'Status Priority',
        resetFilters: 'Reset Filters',
        showingCountTemplate: 'Showing {shown} of {total} issues',
      },
      columns: {
        issue: 'Issue',
        category: 'Category',
        status: 'Status',
        severity: 'Severity',
        counts: 'Evidence / Confirms',
        jurisdiction: 'Jurisdiction',
        updatedIst: 'Updated IST',
        timeline: 'Timeline',
        severityTemplate: 'S{severity}/5',
        evidenceShort: 'ev',
        confirmShort: 'cf',
        myReportsShort: '{count} of yours',
        viewTimeline: 'View timeline for {title}',
      },
      activity: {
        heading: 'Recent Evidence Activity',
        subheading: 'Public accountability updates across your linked and followed issues.',
        emptyHeading: 'No recent activity yet',
        emptyBody:
          'Once you submit or confirm a civic issue, status transitions and linked evidence appear here in IST.',
        inspectIssue: 'Inspect issue',
      },
      empty: {
        myReportsHeading: 'No reports submitted yet',
        myReportsBody:
          'Capture a photo, voice note, or description of a local infrastructure issue to start a verified Evidence-to-Accountability record.',
        followedHeading: 'No followed or confirmed issues yet',
        followedBody:
          'Confirm nearby issues on the Civic Intelligence Map to follow their accountability timeline here.',
        filteredHeading: 'No issues match your active filters',
        filteredBody:
          'Try broadening your search query or resetting category, status, and jurisdiction filters.',
        reportFirstCta: 'Report Your First Issue',
        exploreMapCta: 'Explore Intelligence Map',
      },
      error: {
        heading: 'Unable to load Resident Dashboard',
        body: 'We could not fetch your accountability records right now. Please retry or return to the home page.',
        retryCta: 'Retry Dashboard',
        returnHomeCta: 'Return to Home',
      },
      loading: {
        label: 'Loading resident dashboard...',
      },
    },
    map: {
      title: 'Civic Intelligence Map',
      subtitle: 'Clustered Delhi NCR civic issues with advisory jurisdiction routing.',
      loadingCanvas: 'Loading Delhi NCR map canvas...',
      tileErrorBanner:
        'Basemap tiles are temporarily unavailable. Active issue pins and filters remain available below.',
      fallbackNotice:
        'WebGL2 is unavailable in this browser. Showing the accessible issue list view with full filters and routing hints.',
      openAnalytics: 'Analytics',
      closeAnalytics: 'Close analytics drawer',
      analyticsTitle: 'Civic Analyst Drawer',
      analyticsSubtitle: 'Live SLA aging, category and agency breakdowns, and hotspot clusters.',
      heatmapLabel: 'Severity Heatmap',
      heatmapDescription: 'Toggle severity-weighted density overlay on the map.',
      heatmapOn: 'Heatmap On',
      heatmapOff: 'Heatmap Off',
      filtersButton: 'Filters',
      filtersTitle: 'Filter Civic Issues',
      applyFilters: 'Apply',
      localityPlaceholder: 'Search Delhi NCR locality...',
      localityLabel: 'Jump to locality',
      clearLocalitySearch: 'Clear locality search',
      noLocalitiesMatch: 'No matching Delhi NCR localities found.',
      categoryLabel: 'Category',
      allCategories: 'All Categories',
      severityLabel: 'Severity',
      severityAll: 'All Severities',
      severity3Plus: '3+ Moderate+',
      severity4Plus: '4+ High+',
      severity5: '5 Critical',
      statusLabel: 'Status',
      allStatuses: 'All Statuses',
      jurisdictionLabel: 'Jurisdiction',
      allJurisdictions: 'All Jurisdictions',
      resetFilters: 'Reset Filters',
      showingCountTemplate: '{shown} of {total} issues',
      activeFiltersTemplate: '{count} active',
      closePreview: 'Close issue preview',
      advisoryRoutingLabel: 'Advisory Routing Hint',
      advisoryRoutingNote:
        'Advisory estimate only — no live municipal ERP integration or write-back.',
      targetSlaTemplate: 'Target SLA: {window}',
      evidenceCountLabel: 'Evidence',
      confirmCountLabel: 'Confirmations',
      updatedIstLabel: 'Updated',
      viewTimelineCta: 'View Evidence Timeline',
      severityBadgeTemplate: 'Severity {severity}/5',
      noPreviewAsset: 'No photo preview attached',
      noiseReductionHeading: 'Duplicate Noise Reduction',
      noiseReductionSubtitle: 'Consolidated resident evidence strengthening canonical records.',
      duplicatesConsolidatedLabel: 'Duplicates consolidated',
      mergedExcludedTemplate: '{count} merged shadow cluster(s) excluded from active pins',
      openIssuesLabel: 'Open issues',
      closedIssuesLabel: 'Closed issues',
      slaAgingHeading: 'SLA Aging Buckets',
      slaAgingSubheading: 'Open issues grouped by age since creation.',
      categoryBreakdownHeading: 'Category Breakdown',
      agencyBreakdownHeading: 'Agency Breakdown',
      hotspotsHeading: 'Top Hotspot Clusters',
      hotspotsSubheading: 'Click a ward zone to focus the map.',
      flyToHotspotAria: 'Fly map to {wardZone}',
      emptyHotspots: 'No hotspot clusters match the active filters.',
      emptyFilteredHeading: 'No issues match your filters',
      emptyFilteredBody:
        'Reset category, severity, status, or jurisdiction filters to view all active Delhi NCR pins.',
      hotspotMetricsTemplate: '{issues} issues · {evidence} evidence · Max S{severity}',
      panelHeading: 'Civic Intelligence',
      panelScopeLabel: 'Matching active map filters',
      backToOverview: 'Back to overview',
      severityDistributionHeading: 'Severity Distribution',
      issuesFeedHeading: 'Active Issues',
      centerOnMap: 'Center on map',
      resetView: 'Reset view',
      heatmapToggle: 'Heatmap',
      inspectPanelCta: 'Inspect',
      slaBuckets: {
        lt24h: '<24h',
        d1_3: '1–3d',
        d3_7: '3–7d',
        gt7d: '>7d',
      },
    },
    reportWizard: {
      pageTitle: 'AI Reporting Assistant',
      pageSubtitle:
        'Capture photo, voice, or text evidence in English, Hindi, or Hinglish to create a verified Delhi NCR civic record.',
      railHeading: 'Report an issue in 3 simple steps',
      railChecklist1: 'Capture evidence (photo, voice, or text)',
      railChecklist2: 'AI classifies & checks for duplicates',
      railChecklist3: 'Submit for transparent civic action',
      railPrivacyNote:
        'EXIF location metadata is stripped in your browser before upload.',
      step1Title: 'Capture',
      step2Title: 'AI Review',
      step3Title: 'Confirm & Submit',
      back: 'Back',
      next: 'Next',
      stepOfTemplate: 'Step {current} of {total}',
      photoHeading: 'Photo Evidence',
      photoHint: 'JPEG, PNG, or WebP. EXIF metadata is stripped automatically before upload (max 5 MB).',
      photoDropLabel: 'Tap or drop a photo of the issue',
      photoReplace: 'Replace Photo',
      photoRemove: 'Remove Photo',
      photoCompressedTemplate: 'Ready ({sizeKb} KB, EXIF removed)',
      photoInvalidType: 'Please select a valid JPEG, PNG, or WebP image.',
      photoTooLarge: 'Photo exceeds the 5 MB limit even after compression.',
      descriptionLabel: 'Issue Description (EN / HI / Hinglish)',
      descriptionPlaceholder: 'Describe the issue, landmark, and hazard (e.g., Rajiv Chowk Gate 4 ke paas bada gaddha)...',
      voiceHeading: 'Voice Note (Optional)',
      voiceHint: 'Up to 60s. For short clips under 30s, choosing Hindi or English explicitly can improve accuracy.',
      languageAuto: 'Auto (hi-IN + en-IN)',
      languageHindi: 'Hindi (hi-IN)',
      languageEnglish: 'English (en-IN)',
      recordStart: 'Start Recording',
      recordStop: 'Stop Recording',
      recordingLabel: 'Recording...',
      uploadAudioFallback: 'Upload Audio File',
      audioRemove: 'Remove Audio',
      audioTooLarge: 'Audio file must be 10 MB or smaller.',
      audioInvalidType: 'Please upload a WebM, MP4, M4A, WAV, or MP3 file.',
      audioUnsupported: 'Voice recording is unavailable in this browser. Please upload an audio file instead.',
      locationHeading: 'Location Pin (Delhi NCR)',
      useMyLocation: 'Use My Location',
      locatingLabel: 'Locating...',
      gpsFallbackNotice: 'Location permission denied or unavailable. Defaulted to Connaught Place.',
      localitySearchPlaceholder: 'Search Delhi NCR locality...',
      webglFallbackNotice: 'Interactive map unavailable. Pick a locality or enter Delhi NCR coordinates below.',
      manualLatLabel: 'Latitude (28.40–28.90)',
      manualLngLabel: 'Longitude (76.80–77.60)',
      jurisdictionPreviewTemplate: 'Advisory ward: {ward} · {agency}',
      analyzeCta: 'Analyze with AI',
      transcribeFirstCta: 'Transcribe Voice First',
      statusUploading: 'Uploading evidence securely...',
      statusTranscribing: 'Transcribing voice note...',
      statusTranscriptReady: 'Transcript ready for review',
      statusAnalyzing: 'Analyzing evidence with AI...',
      statusReady: 'AI draft ready for review',
      statusFailed: 'Processing failed. Please retry.',
      retryCta: 'Retry',
      transcriptGateHeading: 'Review Voice Transcript',
      transcriptGateHint: 'Fix any misheard Delhi NCR street names or landmarks before running or re-running AI extraction.',
      detectedLanguageTemplate: 'Detected language: {language}',
      reanalyzeCta: 'Re-analyze',
      mismatchBannerTitle: 'Photo and text may describe different issues',
      mismatchBannerBody: 'Please verify the category and attached photo before submitting. This advisory check will not block submission.',
      editableFieldsHeading: 'Editable AI Pre-Fill',
      titleEnLabel: 'Normalized Title (English)',
      summaryEnLabel: 'Normalized Summary (English)',
      originalLanguageLabel: 'Original Language',
      agencyLabel: 'Suggested Agency (Advisory)',
      advisoryInsightsHeading: 'Advisory AI Insights',
      subcategoryLabel: 'Subcategory',
      urgencyRationaleLabel: 'Urgency Rationale',
      landmarksLabel: 'Landmark Hints',
      actionabilityLabel: 'Actionability',
      consistencyLabel: 'Vision–Text Consistency',
      actionabilityValues: {
        actionable: 'Actionable',
        needs_clarification: 'Needs Clarification',
        non_actionable: 'Non-Actionable',
      },
      provenanceVerified: 'AI Verified',
      provenanceDemoFallback: 'Demo Fallback',
      confidenceTemplate: '{percent}% confidence',
      whyButton: 'Why?',
      provenanceTitle: 'AI Provenance Details',
      modelIdLabel: 'Model ID',
      promptVersionLabel: 'Prompt Version',
      modeLabel: 'Execution Mode',
      factorsLabel: 'Contributing Factors',
      humanEditedLabel: 'Edited by Resident',
      noHumanEdits: 'None',
      reviewSummaryHeading: 'Review Your Report',
      privacyHeading: 'Public Attribution Privacy',
      hideNameHint: 'Mask your name on public issue pages and timelines while keeping your report verified.',
      publicPreviewLabel: 'Publicly shown as',
      verifiedResidentLabel: 'Verified Resident',
      submitCta: 'Submit Civic Report',
      submittingLabel: 'Submitting report...',
      successHeading: 'Report submitted successfully',
      successBody: 'Your evidence is now linked to a trackable canonical civic record with a transparent accountability timeline.',
      viewIssueTimelineCta: 'View Issue Timeline',
      goToDashboardCta: 'Go to Dashboard',
      reportAnotherCta: 'Report Another Issue',
      dupCheckingLabel: 'Checking for nearby duplicate issues...',
      dupCheckUnavailable:
        'Nearby duplicate check is temporarily unavailable. You can still submit your report.',
      dupPromptHeading: 'Similar nearby issue found',
      dupPromptSubheading:
        'Confirm and attach your evidence to strengthen one canonical record, or submit separately.',
      dupAutoLinkNoticeTitle: 'Likely exact match detected',
      dupAutoLinkNoticeBody:
        'Submitting will automatically link your evidence to this nearby record. You can undo after submitting.',
      dupDistanceTemplate: '{meters} m away',
      dupMatchScoreTemplate: '{percent}% match',
      dupFactorSameCategory: 'Same category',
      dupFactorTextMatchTemplate: '{percent}% text match',
      dupFactorGeoFallback: 'Location & category match',
      dupConfirmAttachCta: '+1 Confirm & Attach My Evidence',
      dupSubmitSeparateCta: 'Submit as Separate Issue',
      dupAutoLinkedSuccessHeading:
        'Evidence linked to an existing canonical issue',
      dupAutoLinkedSuccessBody:
        'Your evidence strengthened the verified record below. No duplicate ticket was created.',
      dupAttachedSuccessHeading: 'Confirmed & evidence attached',
      dupUndoPrompt: 'Not the same issue? Submit as Separate Issue',
      dupUndoingLabel: 'Splitting into separate issue...',
      dupUndoSuccess: 'Moved your evidence to a new separate issue.',
    },
    issueTimeline: {
      canonicalIdLabel: 'Canonical ID',
      advisoryRoutingLabel: 'Advisory Jurisdiction Routing',
      targetSlaTemplate: 'Target SLA: {window}',
      evidenceCountLabel: 'Evidence Count',
      confirmCountLabel: 'Confirmations',
      uniqueReportersLabel: 'Unique Reporters',
      priorityIndexLabel: 'Priority Index',
      viewOnMapCta: 'View on Civic Map',
      open311Open: 'Open',
      open311Closed: 'Closed',
      statusMerged: 'Merged',
      statusRejected: 'Rejected',
      severityTemplate: 'Severity {severity}/5',
      updatedIstLabel: 'Updated',
      backToMapLabel: 'Back to Intelligence Map',
      mergedBannerTitle: 'This report was consolidated into a canonical issue',
      mergedBannerBody:
        'Its history remains preserved below for full transparency. Follow live updates and accountability actions on the primary canonical record.',
      mergedBannerCta: 'View Canonical Issue',
      filtersHeading: 'Filter timeline events',
      filterAll: 'All',
      filterEvidence: 'Evidence',
      filterAi: 'AI Decisions',
      filterAccountability: 'Accountability Actions',
      sortOldest: 'Oldest first',
      sortNewest: 'Newest first',
      emptyFilteredHeading: 'No events in this category',
      emptyFilteredBody:
        'No public timeline entries match the selected filter. Reset to All to view the complete record.',
      resetFilterCta: 'Show all events',
      emptyTimelineHeading: 'No public timeline events yet',
      emptyTimelineBody:
        'Public submissions, AI decisions, and accountability updates will appear here as they are recorded.',
      originalToggleLabel: 'Original HI/Hinglish',
      normalizedToggleLabel: 'Normalized EN',
      sideBySideHint: 'Side-by-side comparison',
      photoAttachedBadge: 'Photo evidence attached',
      audioTranscriptLabel: 'Voice transcript',
      reopenedHighlightBadge: 'Reopened',
      aiDecisionLabel: 'AI Decision',
      humanReviewedBadge: 'Human-reviewed',
      overrideNoteLabel: 'Review Note',
      statusTransitionTemplate: '{from} → {to}',
      evidenceSummaryLabel: 'Evidence Summary',
      linkedMediaHeading: 'Linked Evidence Media',
      confirmFollowCta: '+1 Confirm / Follow',
      followingUnfollowCta: 'Following — Unfollow',
      confirmingLabel: 'Updating confirmation...',
      signInToConfirmCta: '+1 Confirm / Follow',
      confirmSuccessToast: 'Added your confirmation. You are now following this issue.',
      unconfirmSuccessToast: 'Removed your confirmation from this issue.',
      confirmErrorToast: 'Could not update confirmation right now. Please try again.',
      confirmUnavailableMerged: 'Confirmations are tracked on the canonical target issue.',
      resolutionProofHeading: 'Resolution Proof',
      resolutionNoteLabel: 'Resolution Note',
      resolvedAtLabel: 'Resolved',
      resolutionVerifiedRoleLabel: 'Verified by',
      timelineCardHeading: 'Accountability Timeline',
      evidenceGalleryHeadingTemplate: 'Evidence ({count})',
      issueDetailsHeading: 'Issue Details',
      photoPreviewTitle: 'Evidence Preview',
      noPublicPhotosNote: 'No public photo attachments yet.',
      reopenButtonCta: 'Not Actually Fixed — Reopen',
      reopenDialogTitle: 'Not Actually Fixed — Reopen Issue',
      reopenDialogDescription:
        'Explain why this issue still needs attention. Reopening restores Open status, appends a public accountability event, and notifies reviewers.',
      reopenNoteLabel: 'Reopen Explanation',
      reopenNotePlaceholder:
        'Describe what remains unresolved, safety hazards, or fresh observations at this site...',
      reopenNoteHint: 'Minimum 10 characters, maximum 1000 characters.',
      reopenPhotoLabel: 'Proof Photo (Optional)',
      reopenPhotoHint:
        'JPEG, PNG, or WebP. EXIF metadata is stripped automatically before upload (max 5 MB).',
      reopenPhotoRemove: 'Remove photo',
      reopenPhotoReadyTemplate: 'Ready ({sizeKb} KB, EXIF removed)',
      reopenSubmitCta: 'Submit Reopen Request',
      reopenSubmittingLabel: 'Reopening issue...',
      reopenCancelCta: 'Cancel',
      reopenSuccessToast: 'Issue reopened and recorded on the public accountability timeline.',
      reopenConflictToast:
        'This issue was updated by someone else. Refreshing the latest record — please review and retry.',
      reopenForbiddenNotice:
        'Only the report author, residents who confirmed this issue, or moderators can reopen a resolved issue.',
      reopenSignInPrompt: 'Sign in to reopen if this issue is not fixed',
      reopenNoteError: 'Please enter between 10 and 1000 characters explaining why this issue is not fixed.',
      reopenPhotoError: 'Could not process the selected photo. Please use a valid JPEG, PNG, or WebP image under 5 MB.',
      notFoundHeading: 'Civic issue not found',
      notFoundBody:
        'This canonical issue ID does not exist or is unavailable publicly. Return to the Intelligence Map to browse active Delhi NCR records.',
      notFoundCta: 'Explore Intelligence Map',
      errorHeading: 'Unable to load issue timeline',
      errorBody:
        'We could not fetch the Evidence-to-Accountability record right now. Please retry or return to the Intelligence Map.',
      retryCta: 'Retry Timeline',
      loadingLabel: 'Loading Evidence-to-Accountability timeline...',
    },
    moderator: {
      pageTitle: 'Moderator Triage Workspace',
      roleBadge: 'Moderator',
      subtitle:
        'Review incoming civic issues, resolve duplicate clusters, override AI classifications with audit notes, and verify resolution proof.',
      refreshButton: 'Refresh Queue',
      refreshingLabel: 'Refreshing...',
      errorHeading: 'Unable to refresh moderator queue',
      errorBody:
        'We could not fetch the latest triage queue right now. Retry to load fresh server records.',
      retryCta: 'Retry Queue',
      conflictToast:
        'This issue was updated concurrently. Refreshing the latest queue...',
      accessDeniedBadge: '403 Forbidden',
      accessDeniedTitle: 'Moderator access required',
      accessDeniedBody:
        'Your current account does not have permission to access the Moderator Triage Workspace. Return to your resident dashboard or explore the public Intelligence Map.',
      backToDashboardCta: 'Back to Dashboard',
      openMapCta: 'Open Civic Map',
      kpis: {
        needsVerification: 'Needs Verification',
        needsVerificationHint: 'Reported & pending review',
        needsVerificationTooltip:
          'Active canonical issues in reported or needs_review stage awaiting moderator triage.',
        duplicateReview: 'Duplicate Review',
        duplicateReviewHint: 'Pending candidate pairs',
        duplicateReviewTooltip:
          'Borderline duplicate issue pairs flagged by geospatial proximity and multilingual embedding similarity.',
        reopened: 'Reopened',
        reopenedHint: 'Flagged as not yet fixed',
        reopenedTooltip:
          'Previously resolved canonical issues reopened by residents because the issue persists.',
        highSeverity: 'High Severity',
        highSeverityHint: 'Open issues rated S4–S5',
        highSeverityTooltip:
          'Non-merged, active issues currently rated severity 4 or 5 that warrant urgent attention.',
      },
      tabs: {
        needsVerification: 'Needs Verification',
        duplicateReview: 'Duplicate Review',
        reopened: 'Reopened',
        highSeverity: 'High Severity',
        mergedHistory: 'Merged History',
      },
      filters: {
        searchLabel: 'Search queue',
        searchPlaceholder: 'Search title, area, ward, or issue ID...',
        categoryLabel: 'Category',
        allCategories: 'All categories',
        jurisdictionLabel: 'Jurisdiction',
        allJurisdictions: 'All jurisdictions',
        resetFilters: 'Reset filters',
        showingTemplate: 'Showing {shown} of {total}',
      },
      actions: {
        reviewIssue: 'Review Issue',
        openTimeline: 'Open Timeline',
        merge: 'Merge',
        dismiss: 'Dismiss',
        dismissing: 'Dismissing...',
        unmerge: 'Unmerge',
        split: 'Split',
        verify: 'Verify Report',
        verifying: 'Verifying...',
        reject: 'Reject',
        rejecting: 'Rejecting...',
        saveOverride: 'Save Override',
        savingOverride: 'Saving override...',
        updateStage: 'Update Stage',
        updatingStage: 'Updating stage...',
        cancel: 'Cancel',
        confirm: 'Confirm',
        inspect: 'Inspect',
        submitting: 'Submitting...',
      },
      statuses: {
        reported: 'Reported',
        needs_review: 'Needs Review',
        in_progress: 'In Progress',
        reopened: 'Reopened',
        resolved: 'Resolved',
        merged: 'Merged',
        rejected: 'Rejected',
      },
      open311: {
        open: 'Open',
        closed: 'Closed',
      },
      counts: {
        evidenceLabel: 'evidence',
        confirmLabel: 'confirms',
        uniqueReportersLabel: 'reporters',
        severityTemplate: 'Severity {severity}/5',
        versionTemplate: 'v{version}',
      },
      duplicate: {
        distanceTemplate: '{meters} m away',
        similarityTemplate: '{percent}% similarity',
        combinedScoreTemplate: '{percent}% combined score',
        sameCategoryBadge: 'Same category',
        differentCategoryBadge: 'Cross-category',
        sourceLabel: 'Source (will merge out)',
        targetLabel: 'Target canonical issue',
        swapDirection: 'Swap Direction',
        emptyHeading: 'No pending duplicate pairs',
        emptyBody:
          'All borderline duplicate clusters matching the current filter have been reviewed.',
        dismissSuccessToast: 'Duplicate pair dismissed.',
        dismissErrorToast: 'Could not dismiss duplicate pair. Please retry.',
        summaryLabel: 'AI Match Summary',
        spotlightHeading: 'Duplicate Comparison',
        spotlightMatchTemplate: '{percent}% Match · {meters} m away',
        spotlightMergeCta: 'Merge as Canonical',
        spotlightPagerTemplate: '{current} of {total}',
        spotlightPrevLabel: 'Previous duplicate pair',
        spotlightNextLabel: 'Next duplicate pair',
        spotlightPinButton: 'Compare',
        spotlightPinnedBadge: 'Pinned',
        spotlightSourceShort: 'Source',
        spotlightTargetShort: 'Canonical',
        spotlightEmptyHeading: 'All clear for duplicates',
        spotlightEmptyBody:
          'No duplicate candidate pairs match the current queue filters.',
      },
      mergeDialog: {
        title: 'Merge Duplicate Issue',
        description:
          'Consolidate the source issue into the primary canonical target. Evidence items, reports, and confirmations remain preserved with a reversible snapshot.',
        directionLabel: 'Merge direction',
        sourceBadge: 'Source (merged out)',
        targetBadge: 'Canonical target',
        nonDestructiveNote:
          'Zero evidence deletion: a full pre-mutation snapshot is recorded so this merge can be reversed from Merged History.',
        reasonLabel: 'Merge Reason',
        reasonPlaceholder:
          'Explain why these records describe the same physical civic issue (e.g., matching landmark and photo evidence)...',
        reasonHint: 'Minimum 10 characters required for audit accountability.',
        charCountTemplate: '{count} / {min}+ chars',
        submitCta: 'Confirm Merge',
        successToast: 'Issues merged and recorded on both accountability timelines.',
        errorFallback: 'Could not merge issues. Please review inputs and retry.',
        invalidTargetError: 'Both issues must be active and eligible to swap.',
      },
      unmergeDialog: {
        title: 'Reverse Merge (Unmerge)',
        description:
          'Restore the merged source issue and detach its original evidence items and confirmation delta using the stored pre-mutation snapshot.',
        snapshotHeading: 'Pre-mutation snapshot summary',
        sourceToTargetLabel: 'Relationship',
        movedEvidenceCountTemplate: '{count} moved evidence items',
        previousSourceStatusLabel: 'Previous source status',
        confirmDeltaLabel: 'Confirmation delta',
        reasonLabel: 'Unmerge Reason',
        reasonPlaceholder:
          'Explain why these reports should be separated back into distinct canonical issues...',
        reasonHint: 'Minimum 10 characters required for audit accountability.',
        charCountTemplate: '{count} / {min}+ chars',
        submitCta: 'Confirm Unmerge',
        successToast:
          'Merge reversed and compensating timeline events recorded.',
        errorFallback: 'Could not reverse this merge. Please retry.',
      },
      splitDialog: {
        title: 'Split Evidence into New Canonical Issue',
        description:
          'Select specific evidence items to carve out into a new independent canonical issue while keeping at least 1 item on the original record.',
        checklistHeading: 'Select evidence items to move',
        checklistHint:
          'Each moved evidence item keeps its original text, media link, and language metadata intact.',
        selectedCountTemplate: '{count} selected to move',
        remainingCountTemplate: '{count} remaining on source',
        keepAtLeastOneWarning:
          'Keep at least 1 evidence item on the original canonical issue.',
        selectAtLeastOneWarning: 'Select at least 1 evidence item to split.',
        newIssueTitleLabel: 'New Canonical Issue Title',
        newIssueTitlePlaceholder:
          'Enter a clear title for the separated civic issue...',
        newIssueTitleHint: 'Minimum 5 characters.',
        reasonLabel: 'Split Reason',
        reasonPlaceholder:
          'Explain why the selected evidence belongs to a separate location or issue...',
        reasonHint: 'Minimum 10 characters required for audit accountability.',
        charCountTemplate: '{count} / {min}+ chars',
        submitCta: 'Confirm Split',
        successToast:
          'Evidence split into a new canonical issue with compensating timeline events.',
        errorFallback: 'Could not split evidence items. Please retry.',
      },
      triageSheet: {
        title: 'Issue Triage & Accountability',
        subtitle:
          'Verify evidence, override AI predictions non-destructively, or advance lifecycle status with Open311 notes.',
        provenanceHeading: 'Latest AI Classification',
        noProvenanceNote: 'No AI classification provenance recorded yet.',
        quickActionsHeading: 'Verification Actions',
        splitHintDisabled: 'Needs at least 2 evidence items to split.',
        rejectPanelHeading: 'Reject Issue Report',
        rejectReasonLabel: 'Rejection Reason',
        rejectReasonPlaceholder:
          'Explain why this report is non-actionable, invalid, or outside civic scope...',
        rejectReasonHint: 'Minimum 10 characters. Original evidence is never deleted.',
        verifySuccessToast: 'Report verified and recorded on the timeline.',
        rejectSuccessToast: 'Issue rejected and closed with public audit note.',
        overrideHeading: 'AI Category & Severity Override',
        overrideAuditNote:
          'Original AI output JSON is preserved intact for auditing. Your override logs a human-reviewed note visible in the public Why? popover.',
        overrideCategoryLabel: 'Category',
        overrideSeverityLabel: 'Severity (1–5)',
        overrideNoteLabel: 'Override Note',
        overrideNotePlaceholder:
          'State why category or severity is being corrected...',
        overrideNoteHint: 'Minimum 5 characters.',
        overrideSuccessToast: 'AI override saved without overwriting original model output.',
        stageHeading: 'Lifecycle Stage & Resolution',
        nextStatusLabel: 'Next Lifecycle Stage',
        statusNoteLabel: 'Open311 Status Note',
        statusNotePlaceholder:
          'Record field action taken, agency routing update, or resolution verification...',
        statusNoteHint: 'Minimum 5 characters.',
        noTransitionsAvailable:
          'No lifecycle stage transitions are available for a merged issue.',
        stageSuccessToast: 'Lifecycle stage updated and timeline event appended.',
        actionErrorFallback: 'Could not complete this moderation action. Please retry.',
        evidencePreviewHeading: 'Linked Evidence Items',
        privatePhotoLabel: 'Private uploaded photo',
      },
      closingPhoto: {
        attachLabel: 'Resolution Proof Photo (Optional)',
        attachHint:
          'JPEG, PNG, or WebP. EXIF metadata is stripped automatically before upload and checked by AI as an advisory signal.',
        checkingLabel: 'Running advisory closing-photo check...',
        uploadingLabel: 'Compressing & uploading proof photo...',
        consistentTitle: 'Advisory check: consistent proof photo',
        consistentSubtitle:
          'No visual warnings detected. You may proceed to resolve with a status note.',
        warningTitle: 'Advisory warning — human review recommended',
        warningSubtitle:
          'AI flagged potential concerns on this closing photo. This check is strictly non-blocking — you can still resolve the issue after reviewing.',
        removePhoto: 'Remove photo',
        uploadError:
          'Could not compress or upload this photo. Use a valid JPEG, PNG, or WebP image under 5 MB.',
        checkError:
          'Advisory AI photo check is unavailable right now. You may still proceed to resolve with a note.',
        readyTemplate: 'Uploaded ({sizeKb} KB, EXIF stripped)',
        flags: {
          blank_or_dark: 'Blank or dark image',
          recycled_or_duplicate: 'Recycled or duplicate photo',
          location_mismatch: 'Location mismatch',
          category_mismatch: 'Category mismatch',
          low_clarity: 'Low clarity / blurry',
        },
      },
      mergedHistory: {
        activeBadge: 'Active Merge',
        reversedBadge: 'Reversed',
        movedEvidenceTemplate: '{count} evidence items moved',
        confirmDeltaTemplate: '+{count} confirm delta',
        previousStatusTemplate: 'Prior status: {status}',
        mergedByTemplate: 'Merged by {actor}',
        reversedByTemplate: 'Reversed by {actor}',
        reasonLabel: 'Reason',
        emptyHeading: 'No merge history records',
        emptyBody: 'No historical merges match the current search or filters.',
      },
      emptyStates: {
        needsVerificationHeading: 'Verification queue is clear',
        needsVerificationBody:
          'No reported or needs-review issues match the active filters.',
        reopenedHeading: 'No reopened issues',
        reopenedBody:
          'No resolved civic issues are currently flagged as reopened.',
        highSeverityHeading: 'No open high-severity issues',
        highSeverityBody:
          'No active issues rated severity 4 or 5 match your current filters.',
        filteredHeading: 'No items match your active filters',
        filteredBody:
          'Clear search text or reset category and jurisdiction filters.',
      },
      issueMeta: {
        reopenedBadge: 'Reopened',
        highSeverityBadge: 'High Severity',
        mergedIntoTemplate: 'Merged into {target}',
      },
    },
  },
  hi: {
    nav: {
      map: 'मैप',
      dashboard: 'डैशबोर्ड',
      reportIssue: 'समस्या रिपोर्ट करें',
      moderator: 'मॉडरेटर',
      designSystem: 'डिज़ाइन सिस्टम',
      signIn: 'साइन इन',
      returnHome: 'होम पर लौटें',
      openMenu: 'नेविगेशन मेनू खोलें',
      closeMenu: 'नेविगेशन मेनू बंद करें',
      skipToContent: 'मुख्य सामग्री पर जाएं',
      languageGroupLabel: 'इंटरफ़ेस भाषा',
      brandWordmark: 'CivicLens',
    },
    hero: {
      eyebrow: 'दिल्ली एनसीआर · साक्ष्य से जवाबदेही',
      h1: 'हर रिपोर्ट एक सत्यापित नागरिक रिकॉर्ड को मजबूत बनाती है।',
      subtitle:
        'दिल्ली एनसीआर की बुनियादी ढांचे की समस्याएं फोटो, आवाज़ या टेक्स्ट से दर्ज करें। CivicLens डुप्लिकेट रिपोर्ट को एक ट्रैक करने योग्य साक्ष्य-से-जवाबदेही टाइमलाइन में जोड़ता है।',
      primaryCta: 'इंटेलिजेंस मैप देखें',
      secondaryCta: 'साइन इन / समस्या रिपोर्ट करें',
      convergenceBadge: '3 जुड़ी रिपोर्ट → 1 मुख्य समस्या',
      convergenceTitle: 'राजीव चौक मेट्रो गेट 4 के पास गहरा गड्ढा',
      convergenceLocation: 'कनॉट प्लेस · NDMC',
      incomingLabel: 'आने वाले नागरिक साक्ष्य',
      canonicalLabel: 'मुख्य समस्या रिकॉर्ड',
      inspectTimeline: 'इशू टाइमलाइन देखें',
    },
    impact: {
      heading: 'लाइव साक्ष्य एकत्रीकरण प्रभाव',
      subheading: 'दिल्ली एनसीआर सैंपल डेटा से रिपॉज़िटरी एडाप्टर द्वारा सीधे गणना किए गए आँकड़े।',
      canonicalIssues: 'मुख्य समस्याएं',
      totalEvidenceReports: 'कुल साक्ष्य रिपोर्ट',
      noiseReduction: 'डुप्लिकेट शोर में कमी',
      activeWards: 'सक्रिय दिल्ली एनसीआर वार्ड',
      errorMessage:
        'रिपॉज़िटरी एडाप्टर से लाइव प्रभाव आँकड़े लोड नहीं हो सके। आँकड़े पुनः लोड करें या अपने एनवायरनमेंट में DATA_SOURCE कॉन्फ़िगरेशन जांचें।',
      retryCta: 'आँकड़े पुनः लोड करें',
    },
    steps: {
      heading: 'साक्ष्य-से-जवाबदेही कैसे काम करती है',
      subheading: 'तीन व्यवस्थित चरण बिखरी हुई शिकायतों को पारदर्शी नागरिक कार्रवाई में बदलते हैं।',
      step1Title: '1. साक्ष्य दर्ज करें',
      step1Description:
        'नागरिक दिल्ली एनसीआर लोकेशन पिन के साथ अंग्रेज़ी, हिंदी या हिंग्लिश में फोटो, आवाज़ या टेक्स्ट रिपोर्ट भेजते हैं।',
      step2Title: '2. AI डुप्लिकेट जोड़ता है',
      step2Description:
        'भौगोलिक निकटता और बहुभाषी समानता दोहराई गई रिपोर्ट को एक मुख्य नागरिक समस्या से जोड़ती है।',
      step3Title: '3. सार्वजनिक जवाबदेही टाइमलाइन',
      step3Description:
        'हर जुड़ी रिपोर्ट, पुष्टि और स्थिति बदलाव नागरिकों और मॉडरेटरों के लिए पारदर्शी टाइमलाइन पर दिखता है।',
    },
    samples: {
      heading: 'दिल्ली एनसीआर की मुख्य समस्याएं (नमूना)',
      subheading: 'पारदर्शी संख्याओं के साथ मूल भाषा में सुरक्षित वास्तविक रिपोर्ट रिकॉर्ड।',
      viewTimeline: 'साक्ष्य टाइमलाइन देखें',
      emptyHeading: 'अभी कोई नमूना समस्या उपलब्ध नहीं है',
      emptyBody:
        'इस फ़िल्टर के लिए लोकल डेमो डेटा लोड नहीं हुआ है। फ़िल्टर रीसेट करें या सिविक इंटेलिजेंस मैप पर सक्रिय समस्याएं देखें।',
      evidenceLabel: 'साक्ष्य रिपोर्ट',
      confirmLabel: 'पुष्टियाँ',
    },
    categories: {
      pothole: 'गड्ढा',
      garbage: 'कचरा',
      water_leakage: 'पानी का रिसाव',
      streetlight: 'स्ट्रीटलाइट',
      drainage: 'जल निकासी',
    },
    statuses: {
      reported: 'दर्ज की गई',
      in_progress: 'प्रगति पर',
      needs_review: 'समीक्षा आवश्यक',
      reopened: 'पुनः खोली गई',
      resolved: 'समाधान हो गया',
    },
    reportLabels: {
      photo: 'फोटो',
      voiceNote: 'वॉयस नोट',
      description: 'विवरण',
      locationPin: 'लोकेशन पिन',
      hideNamePublicly: 'नाम सार्वजनिक न करें',
      submitReport: 'रिपोर्ट जमा करें',
      category: 'श्रेणी',
      severity: 'गंभीरता',
    },
    footer: {
      tagline: 'दिल्ली एनसीआर के लिए साक्ष्य-से-जवाबदेही नागरिक इंटेलिजेंस।',
      primaryCta: 'सिविक मैप खोलें',
      secondaryCta: 'डिज़ाइन सिस्टम देखें',
      localDemoMode: 'लोकल डेमो मोड',
      navigationHeading: 'CivicLens एक्सप्लोर करें',
      copyright: 'CivicLens · AWS Amplify Your Ideas हैकाथॉन प्रोटोटाइप',
    },
    previews: {
      upcomingBadgeTemplate: 'फ़ेज़ {phase} प्रीव्यू',
      openDesignSystem: 'डिज़ाइन सिस्टम देखें',
      map: {
        badge: 'फ़ेज़ 5 प्रीव्यू',
        title: 'सिविक इंटेलिजेंस मैप',
        summary:
          'दिल्ली एनसीआर की क्लस्टर समस्याओं, श्रेणी फ़िल्टर और विश्लेषक ड्रॉअर के साथ इंटरैक्टिव MapLibre मानचित्र।',
      },
      dashboard: {
        badge: 'फ़ेज़ 4 प्रीव्यू',
        title: 'नागरिक डैशबोर्ड',
        summary:
          'दर्ज किए गए साक्ष्य, जुड़ी मुख्य समस्याएं, स्थिति अपडेट और समाधान टाइमलाइन के लिए व्यक्तिगत कार्यस्थान।',
      },
      report: {
        badge: 'फ़ेज़ 6 प्रीव्यू',
        title: 'AI रिपोर्टिंग सहायक',
        summary:
          'स्वचालित वर्गीकरण, डुप्लिकेट पहचान और गोपनीयता विकल्पों के साथ फोटो, हिंदी/अंग्रेज़ी आवाज़ और टेक्स्ट रिपोर्टिंग।',
      },
      issueDetail: {
        badge: 'फ़ेज़ 8 प्रीव्यू',
        title: 'मुख्य समस्या टाइमलाइन',
        summary:
          'जुड़ी नागरिक रिपोर्ट, +1 पुष्टियाँ, क्षेत्राधिकार विवरण और ऑडिट इतिहास दिखाने वाला पूर्ण जवाबदेही रिकॉर्ड।',
      },
      moderator: {
        badge: 'फ़ेज़ 9 प्रीव्यू',
        title: 'मॉडरेटर ट्राइएज कतार',
        summary:
          'सीमावर्ती डुप्लिकेट समूहों की समीक्षा करें, मुख्य समस्याओं को मर्ज या अलग करें और सत्यापित स्थिति बदलाव दर्ज करें।',
      },
      signIn: {
        badge: 'फ़ेज़ 3 प्रीव्यू',
        title: 'साइन इन और भूमिकाएं',
        summary:
          'दिल्ली एनसीआर के नागरिकों, मॉडरेटरों और नागरिक विश्लेषकों के लिए Cognito आधारित प्रमाणीकरण।',
      },
    },
    designSystem: {
      heading: 'CivicLens डिज़ाइन सिस्टम सैंडबॉक्स',
      subheading:
        'OKLCH रंग टोकन, टाइपोग्राफी स्केल, देवनागरी मात्रा सुरक्षा, Radix प्रिमिटिव्स और नेस्टेड स्क्रॉल लॉक का लाइव सत्यापन।',
      colorsHeading: 'OKLCH रंग पैलेट और सेमैंटिक टोकन',
      typographyHeading: '4-साइज़ / 2-वेट टाइपोग्राफी स्केल',
      matraCheckLabel: 'देवनागरी मात्रा क्लिपिंग जांच',
      matraCheckNote:
        'सत्यापित करें कि ऊपर और नीचे की मात्राएं बटन, बैज, इनपुट या हेडलाइन में कभी कटती नहीं हैं (line-height >= 1.5)।',
      primitivesHeading: 'Radix आधारित shadcn/ui प्रिमिटिव्स',
      badgesHeading: 'सेमैंटिक स्थिति और फ़ॉलबैक पिल्स',
      modalSectionHeading: 'रेफ़-काउंटेड मॉडल स्क्रॉल लॉक टेस्ट',
      modalOpenButton: 'प्रीव्यू मॉडल खोलें',
      modalCloseButton: 'प्रीव्यू मॉडल बंद करें',
      modalTitle: 'नेस्टेड स्क्रॉल और मॉडल लॉक जांच',
      modalDescription:
        'यह डायलॉग खोलने से रेफ़-काउंटेड लॉक बढ़ता है और भीतर की नेटिव स्क्रॉलिंग सुरक्षित रखते हुए बैकग्राउंड Lenis स्क्रॉल रुकता है।',
      scrollableTableHeading: 'सीमित नेटिव-स्क्रॉल तालिका',
      scrollableTableLabel: 'स्क्रॉल करने योग्य नमूना समस्या रिकॉर्ड (data-lenis-prevent)',
    },
    auth: {
      signInTitle: 'CivicLens में साइन इन करें',
      signInSubtitle:
        'अपने दिल्ली एनसीआर नागरिक कार्यस्थान तक पहुँचें, साक्ष्य जमा करें और सार्वजनिक नाम प्रदर्शन नियंत्रित करें।',
      tabSignIn: 'साइन इन',
      tabSignUp: 'साइन अप',
      emailLabel: 'ईमेल पता',
      emailPlaceholder: 'resident@example.com',
      passwordLabel: 'पासवर्ड',
      passwordPlaceholder: 'अपना पासवर्ड दर्ज करें',
      fullNameLabel: 'पूरा नाम',
      fullNamePlaceholder: 'जैसे आरव मेहता',
      confirmCodeLabel: 'सत्यापन कोड',
      confirmCodePlaceholder: '6 अंकों का कोड दर्ज करें',
      signInButton: 'साइन इन करें',
      signUpButton: 'नागरिक खाता बनाएं',
      confirmButton: 'ईमेल सत्यापित करें',
      backToSignIn: 'साइन इन पर लौटें',
      confirmHeading: 'अपना ईमेल सत्यापित करें',
      confirmSubheading:
        'अपना नागरिक खाता सक्रिय करने के लिए ईमेल पर भेजा गया 6 अंकों का सत्यापन कोड दर्ज करें।',
      localAuthNotice:
        'AUTH_MODE=cognito सक्रिय होने पर ईमेल और पासवर्ड प्रमाणीकरण AWS Cognito से चलता है। लोकल डेमो मोड में दाईं ओर दिए गए डेमो कार्ड का उपयोग करें।',
      cognitoUnavailableNotice:
        'इस सर्वर पर Cognito कॉन्फ़िगरेशन अभी उपलब्ध नहीं है। कृपया amplify_outputs.json जनरेट करें या एनवायरनमेंट वेरिएबल्स जांचें।',
      personasHeading: 'वन-क्लिक डेमो भूमिकाएं',
      personasBadge: 'केवल लोकल डेमो',
      personasSubheading:
        'दिल्ली एनसीआर सैंपल डेटा के साथ हर CivicLens भूमिका को तुरंत देखें। Cognito सक्रिय होने पर यह विकल्प पूरी तरह बंद रहता है।',
      demoPersonaTag: 'डेमो प्रोफ़ाइल',
      accountMenuLabel: 'खाता और गोपनीयता मेनू',
      goToWorkspace: 'कार्यस्थान खोलें',
      signOut: 'साइन आउट',
      signingOut: 'साइन आउट हो रहा है...',
      hideNamePublicly: 'नाम सार्वजनिक न करें',
      hideNameDescription:
        'सार्वजनिक समस्या पृष्ठों और टाइमलाइन पर आपका नाम छिपा रहता है जबकि जवाबदेही रिकॉर्ड सत्यापित रहता है।',
      publicLabelPreview: 'सार्वजनिक प्रदर्शन',
      verifiedResident: 'सत्यापित निवासी',
      privacySaved: 'नाम गोपनीयता प्राथमिकता अपडेट की गई।',
      privacyError: 'गोपनीयता प्राथमिकता सहेजी नहीं जा सकी। कृपया पुनः प्रयास करें।',
      genericError: 'साइन इन पूरा नहीं हो सका। कृपया विवरण जांचकर पुनः प्रयास करें।',
      redirectingNotice: 'आपके कार्यस्थान पर जा रहे हैं...',
      signedInNotice: 'सफलतापूर्वक साइन इन हो गया।',
      signUpSuccessNotice: 'ईमेल सत्यापित हो गया। अब आप अपने विवरण से साइन इन कर सकते हैं।',
      roles: {
        residents: 'निवासी',
        moderators: 'मॉडरेटर',
        analysts: 'विश्लेषक',
      },
    },
    dashboard: {
      pageTitle: 'नागरिक डैशबोर्ड',
      welcomeHeadingTemplate: 'वापस स्वागत है, {name}',
      welcomeSubtitle:
        'देखें कि आपकी दर्ज रिपोर्ट और पुष्टियाँ दिल्ली एनसीआर में सत्यापित मुख्य नागरिक रिकॉर्ड को कैसे मजबूत बनाती हैं।',
      reportIssueCta: 'समस्या रिपोर्ट करें',
      kpis: {
        submitted: 'दर्ज रिपोर्ट',
        submittedHint: 'आपकी अपनी दर्ज रिपोर्ट',
        submittedTooltip:
          'आपके द्वारा दर्ज की गई हर व्यक्तिगत रिपोर्ट, जिसमें एक ही मुख्य समस्या के भीतर कई रिपोर्ट भी शामिल हैं।',
        linkedConfirmed: 'जुड़ी / पुष्ट समस्याएं',
        linkedConfirmedHint: 'आपकी पुष्ट अनूठी मुख्य समस्याएं',
        linkedConfirmedTooltip:
          'वे अलग मुख्य समस्याएं जिन पर आपने +1 पुष्टि/फ़ॉलो जोड़ा है। यह नीचे दिए गए "जुड़ी मुख्य समस्याएं" से भिन्न हो सकता है, जो केवल आपकी रिपोर्ट वाले क्लस्टर गिनता है।',
        inProgress: 'प्रगति पर',
        inProgressHint: 'आपकी दर्ज और पुष्ट समस्याओं में',
        inProgressTooltip:
          'आपकी दर्ज और पुष्ट की गई सभी अनूठी समस्याओं में जो वर्तमान में प्रगति पर हैं।',
        resolved: 'समाधान हो गया',
        resolvedHint: 'आपकी दर्ज और पुष्ट समस्याओं में',
        resolvedTooltip:
          'आपकी दर्ज और पुष्ट की गई सभी अनूठी समस्याओं में जिनका सत्यापित समाधान हो चुका है।',
      },
      impact: {
        heading: 'आपका नागरिक प्रभाव और शोर में कमी',
        description:
          'हर जुड़ी रिपोर्ट एक ही मुख्य रिकॉर्ड को मजबूत करती है ताकि टीमें डुप्लिकेट छाँटने की बजाय असली समस्या सुलझाएं।',
        scopeNote:
          'केवल आपकी दर्ज रिपोर्ट से जुड़े मुख्य क्लस्टर पर आधारित — इसमें उन्हीं क्लस्टर में अन्य नागरिकों की पुष्टिकारक रिपोर्ट शामिल हैं, पूरे दिल्ली एनसीआर के कुल आँकड़े नहीं।',
        canonicalIssuesLabel: 'जुड़ी मुख्य समस्याएं',
        canonicalIssuesHint: 'आपकी रिपोर्ट वाले क्लस्टर',
        canonicalIssuesTooltip:
          'वे अनूठी मुख्य समस्याएं जिनमें आपकी कम से कम एक रिपोर्ट शामिल है (एक ही समस्या पर कई रिपोर्ट होने पर दर्ज संख्या से कम, और पुष्टि की गई संख्या से भिन्न हो सकता है)।',
        clusterEvidenceLabel: 'क्लस्टर साक्ष्य',
        clusterEvidenceHint: 'इन क्लस्टर में आपकी + अन्य रिपोर्ट',
        clusterEvidenceTooltip:
          'आपके जुड़े मुख्य क्लस्टर के सभी साक्ष्य — आपकी अपनी रिपोर्ट और अन्य नागरिकों द्वारा उसी समस्या पर दर्ज रिपोर्ट।',
        duplicatesConsolidatedLabel: 'एकीकृत डुप्लिकेट',
        duplicatesConsolidatedHint: 'क्लस्टर में जोड़ी गई अतिरिक्त रिपोर्ट',
        duplicatesConsolidatedTooltip:
          'क्लस्टर साक्ष्य घटाव जुड़ी मुख्य समस्याएं — वे अतिरिक्त रिपोर्ट जो मौजूदा मुख्य समस्याओं में जोड़ी गईं।',
        noiseReductionLabel: 'शोर में कमी',
        noiseReductionHint: 'केवल आपके क्लस्टर (शहरव्यापी नहीं)',
        noiseReductionTooltip:
          'आपकी रिपोर्ट से जुड़े क्लस्टर में एकीकृत रिपोर्ट का प्रतिशत (एकीकृत डुप्लिकेट ÷ क्लस्टर साक्ष्य)। यह होमपेज के दिल्ली एनसीआर-व्यापी आँकड़े से भिन्न हो सकता है।',
        confirmationsLabel: 'जोड़ी गई पुष्टियाँ',
      },
      tabs: {
        myReports: 'मेरी रिपोर्ट',
        followedIssues: 'फॉलो / पुष्ट समस्याएं',
      },
      filters: {
        searchPlaceholder: 'शीर्षक, क्षेत्र, वार्ड या ID खोजें...',
        searchLabel: 'समस्याएं खोजें',
        categoryLabel: 'श्रेणी',
        allCategories: 'सभी श्रेणियाँ',
        statusLabel: 'स्थिति',
        allStatuses: 'सभी स्थितियाँ',
        jurisdictionLabel: 'क्षेत्राधिकार',
        allJurisdictions: 'सभी क्षेत्राधिकार',
        sortLabel: 'क्रमबद्ध करें',
        sortUpdatedDesc: 'अपडेट IST (नवीनतम)',
        sortUpdatedAsc: 'अपडेट IST (पुराना)',
        sortSeverityDesc: 'गंभीरता (5–1)',
        sortEvidenceDesc: 'साक्ष्य संख्या',
        sortStatusAsc: 'स्थिति प्राथमिकता',
        resetFilters: 'फ़िल्टर रीसेट करें',
        showingCountTemplate: 'कुल {total} में से {shown} समस्याएं दिखाई जा रही हैं',
      },
      columns: {
        issue: 'समस्या',
        category: 'श्रेणी',
        status: 'स्थिति',
        severity: 'गंभीरता',
        counts: 'साक्ष्य / पुष्टियाँ',
        jurisdiction: 'क्षेत्राधिकार',
        updatedIst: 'अपडेट IST',
        timeline: 'टाइमलाइन',
        severityTemplate: 'S{severity}/5',
        evidenceShort: 'साक्ष्य',
        confirmShort: 'पुष्टि',
        myReportsShort: 'आपकी {count}',
        viewTimeline: '{title} की टाइमलाइन देखें',
      },
      activity: {
        heading: 'हाल की साक्ष्य गतिविधि',
        subheading: 'आपकी जुड़ी और फॉलो की गई समस्याओं के सार्वजनिक जवाबदेही अपडेट।',
        emptyHeading: 'अभी कोई हालिया गतिविधि नहीं है',
        emptyBody:
          'जब आप कोई समस्या दर्ज या पुष्ट करेंगे, तो स्थिति बदलाव और जुड़े साक्ष्य यहाँ IST समय में दिखेंगे।',
        inspectIssue: 'समस्या देखें',
      },
      empty: {
        myReportsHeading: 'अभी कोई रिपोर्ट दर्ज नहीं की गई है',
        myReportsBody:
          'सत्यापित साक्ष्य-से-जवाबदेही रिकॉर्ड शुरू करने के लिए स्थानीय बुनियादी ढांचे की समस्या की फोटो, आवाज़ या विवरण जोड़ें।',
        followedHeading: 'अभी कोई फॉलो या पुष्ट समस्या नहीं है',
        followedBody:
          'उनकी जवाबदेही टाइमलाइन को यहाँ देखने के लिए सिविक इंटेलिजेंस मैप पर नजदीकी समस्याओं की पुष्टि करें।',
        filteredHeading: 'आपके सक्रिय फ़िल्टर से कोई समस्या मेल नहीं खाती',
        filteredBody:
          'खोज शब्द बदलकर देखें या श्रेणी, स्थिति और क्षेत्राधिकार फ़िल्टर रीसेट करें।',
        reportFirstCta: 'अपनी पहली समस्या रिपोर्ट करें',
        exploreMapCta: 'इंटेलिजेंस मैप देखें',
      },
      error: {
        heading: 'नागरिक डैशबोर्ड लोड नहीं हो सका',
        body: 'अभी आपके जवाबदेही रिकॉर्ड प्राप्त नहीं किए जा सके। कृपया पुनः प्रयास करें या होम पेज पर लौटें।',
        retryCta: 'डैशबोर्ड पुनः लोड करें',
        returnHomeCta: 'होम पर लौटें',
      },
      loading: {
        label: 'नागरिक डैशबोर्ड लोड हो रहा है...',
      },
    },
    map: {
      title: 'सिविक इंटेलिजेंस मैप',
      subtitle: 'सलाहकार क्षेत्राधिकार रूटिंग के साथ दिल्ली एनसीआर की क्लस्टर समस्याएं।',
      loadingCanvas: 'दिल्ली एनसीआर मैप लोड हो रहा है...',
      tileErrorBanner:
        'बेसमैप टाइलें अभी अस्थायी रूप से उपलब्ध नहीं हैं। नीचे सक्रिय समस्या सूची और फ़िल्टर उपलब्ध हैं।',
      fallbackNotice:
        'इस ब्राउज़र में WebGL2 उपलब्ध नहीं है। पूर्ण फ़िल्टर और रूटिंग संकेतों के साथ सुलभ सूची दृश्य दिखाया जा रहा है।',
      openAnalytics: 'विश्लेषण',
      closeAnalytics: 'विश्लेषण ड्रॉअर बंद करें',
      analyticsTitle: 'सिविक विश्लेषक ड्रॉअर',
      analyticsSubtitle: 'लाइव SLA आयु, श्रेणी व एजेंसी विवरण और हॉटस्पॉट क्लस्टर।',
      heatmapLabel: 'गंभीरता हीटमैप',
      heatmapDescription: 'मैप पर गंभीरता-आधारित घनत्व परत चालू या बंद करें।',
      heatmapOn: 'हीटमैप चालू',
      heatmapOff: 'हीटमैप बंद',
      filtersButton: 'फ़िल्टर',
      filtersTitle: 'समस्याएं फ़िल्टर करें',
      applyFilters: 'लागू करें',
      localityPlaceholder: 'दिल्ली एनसीआर क्षेत्र खोजें...',
      localityLabel: 'क्षेत्र पर जाएं',
      clearLocalitySearch: 'खोज साफ़ करें',
      noLocalitiesMatch: 'कोई मिलता-जुलता दिल्ली एनसीआर क्षेत्र नहीं मिला।',
      categoryLabel: 'श्रेणी',
      allCategories: 'सभी श्रेणियाँ',
      severityLabel: 'गंभीरता',
      severityAll: 'सभी गंभीरताएं',
      severity3Plus: '3+ मध्यम+',
      severity4Plus: '4+ उच्च+',
      severity5: '5 गंभीरतम',
      statusLabel: 'स्थिति',
      allStatuses: 'सभी स्थितियाँ',
      jurisdictionLabel: 'क्षेत्राधिकार',
      allJurisdictions: 'सभी क्षेत्राधिकार',
      resetFilters: 'फ़िल्टर रीसेट करें',
      showingCountTemplate: 'कुल {total} में से {shown} समस्याएं',
      activeFiltersTemplate: '{count} सक्रिय',
      closePreview: 'समस्या प्रीव्यू बंद करें',
      advisoryRoutingLabel: 'सलाहकार रूटिंग संकेत',
      advisoryRoutingNote:
        'केवल सलाहकार अनुमान — कोई लाइव नगर निगम ERP एकीकरण या डेटा लेखन नहीं।',
      targetSlaTemplate: 'लक्षित SLA: {window}',
      evidenceCountLabel: 'साक्ष्य',
      confirmCountLabel: 'पुष्टियाँ',
      updatedIstLabel: 'अपडेट',
      viewTimelineCta: 'साक्ष्य टाइमलाइन देखें',
      severityBadgeTemplate: 'गंभीरता {severity}/5',
      noPreviewAsset: 'कोई फोटो प्रीव्यू संलग्न नहीं है',
      noiseReductionHeading: 'डुप्लिकेट शोर में कमी',
      noiseReductionSubtitle: 'मुख्य रिकॉर्ड को मजबूत करने वाले एकीकृत नागरिक साक्ष्य।',
      duplicatesConsolidatedLabel: 'एकीकृत डुप्लिकेट',
      mergedExcludedTemplate: '{count} मर्ज किए गए शैडो क्लस्टर सक्रिय पिन से बाहर रखे गए',
      openIssuesLabel: 'खुली समस्याएं',
      closedIssuesLabel: 'बंद समस्याएं',
      slaAgingHeading: 'SLA आयु वर्ग',
      slaAgingSubheading: 'दर्ज होने के समय के अनुसार खुली समस्याएं।',
      categoryBreakdownHeading: 'श्रेणी विवरण',
      agencyBreakdownHeading: 'एजेंसी विवरण',
      hotspotsHeading: 'प्रमुख हॉटस्पॉट क्लस्टर',
      hotspotsSubheading: 'मैप को केंद्रित करने के लिए वार्ड चुनें।',
      flyToHotspotAria: '{wardZone} पर मैप केंद्रित करें',
      emptyHotspots: 'सक्रिय फ़िल्टर से कोई हॉटस्पॉट क्लस्टर मेल नहीं खाता।',
      emptyFilteredHeading: 'आपके फ़िल्टर से कोई समस्या मेल नहीं खाती',
      emptyFilteredBody:
        'सभी सक्रिय दिल्ली एनसीआर पिन देखने के लिए श्रेणी, गंभीरता, स्थिति या क्षेत्राधिकार फ़िल्टर रीसेट करें।',
      hotspotMetricsTemplate: '{issues} समस्याएं · {evidence} साक्ष्य · अधिकतम S{severity}',
      panelHeading: 'नागरिक इंटेलिजेंस',
      panelScopeLabel: 'सक्रिय मैप फ़िल्टर के अनुसार',
      backToOverview: 'सारांश पर लौटें',
      severityDistributionHeading: 'गंभीरता वितरण',
      issuesFeedHeading: 'सक्रिय समस्याएं',
      centerOnMap: 'मैप पर केंद्रित करें',
      resetView: 'दृश्य रीसेट',
      heatmapToggle: 'हीटमैप',
      inspectPanelCta: 'विवरण देखें',
      slaBuckets: {
        lt24h: '<24h',
        d1_3: '1–3d',
        d3_7: '3–7d',
        gt7d: '>7d',
      },
    },
    reportWizard: {
      pageTitle: 'AI रिपोर्टिंग सहायक',
      pageSubtitle:
        'सत्यापित दिल्ली एनसीआर नागरिक रिकॉर्ड बनाने के लिए अंग्रेज़ी, हिंदी या हिंग्लिश में फोटो, आवाज़ या टेक्स्ट साक्ष्य दर्ज करें।',
      railHeading: '3 आसान चरणों में समस्या दर्ज करें',
      railChecklist1: 'साक्ष्य दर्ज करें (फोटो, आवाज़ या टेक्स्ट)',
      railChecklist2: 'AI वर्गीकरण और डुप्लिकेट जांच करता है',
      railChecklist3: 'पारदर्शी नागरिक कार्रवाई के लिए जमा करें',
      railPrivacyNote:
        'अपलोड से पहले आपके ब्राउज़र में EXIF मेटाडेटा स्वतः हटा दिया जाता है।',
      step1Title: 'साक्ष्य दर्ज करें',
      step2Title: 'AI समीक्षा',
      step3Title: 'पुष्टि और जमा करें',
      back: 'पीछे',
      next: 'आगे',
      stepOfTemplate: 'चरण {current} / {total}',
      photoHeading: 'फोटो साक्ष्य',
      photoHint: 'JPEG, PNG या WebP। अपलोड से पहले EXIF मेटाडेटा स्वतः हटा दिया जाता है (अधिकतम 5 MB)।',
      photoDropLabel: 'समस्या की फोटो चुनें या यहाँ छोड़ें',
      photoReplace: 'फोटो बदलें',
      photoRemove: 'फोटो हटाएं',
      photoCompressedTemplate: 'तैयार ({sizeKb} KB, EXIF हटाया गया)',
      photoInvalidType: 'कृपया एक मान्य JPEG, PNG या WebP इमेज चुनें।',
      photoTooLarge: 'संपीड़न के बाद भी फोटो 5 MB सीमा से बड़ी है।',
      descriptionLabel: 'समस्या का विवरण (EN / HI / Hinglish)',
      descriptionPlaceholder: 'समस्या, लैंडमार्क और जोखिम लिखें (जैसे राजीव चौक गेट 4 के पास गहरा गड्ढा)...',
      voiceHeading: 'वॉयस नोट (वैकल्पिक)',
      voiceHint: 'अधिकतम 60s। 30s से छोटे क्लिप के लिए हिंदी या अंग्रेज़ी चुनने से सटीकता बेहतर हो सकती है।',
      languageAuto: 'ऑटो (hi-IN + en-IN)',
      languageHindi: 'हिंदी (hi-IN)',
      languageEnglish: 'अंग्रेज़ी (en-IN)',
      recordStart: 'रिकॉर्डिंग शुरू करें',
      recordStop: 'रिकॉर्डिंग रोकें',
      recordingLabel: 'रिकॉर्ड हो रहा है...',
      uploadAudioFallback: 'ऑडियो फ़ाइल अपलोड करें',
      audioRemove: 'ऑडियो हटाएं',
      audioTooLarge: 'ऑडियो फ़ाइल 10 MB या उससे छोटी होनी चाहिए।',
      audioInvalidType: 'कृपया WebM, MP4, M4A, WAV या MP3 फ़ाइल अपलोड करें।',
      audioUnsupported: 'इस ब्राउज़र में वॉयस रिकॉर्डिंग उपलब्ध नहीं है। कृपया ऑडियो फ़ाइल अपलोड करें।',
      locationHeading: 'लोकेशन पिन (दिल्ली एनसीआर)',
      useMyLocation: 'मेरी लोकेशन उपयोग करें',
      locatingLabel: 'लोकेशन खोज रहे हैं...',
      gpsFallbackNotice: 'लोकेशन अनुमति अस्वीकृत या अनुपलब्ध है। कनॉट प्लेस डिफ़ॉल्ट चुना गया है।',
      localitySearchPlaceholder: 'दिल्ली एनसीआर क्षेत्र खोजें...',
      webglFallbackNotice: 'इंटरैक्टिव मैप उपलब्ध नहीं है। नीचे क्षेत्र चुनें या निर्देशांक दर्ज करें।',
      manualLatLabel: 'अक्षांश (28.40–28.90)',
      manualLngLabel: 'देशांतर (76.80–77.60)',
      jurisdictionPreviewTemplate: 'सलाहकार वार्ड: {ward} · {agency}',
      analyzeCta: 'AI से विश्लेषण करें',
      transcribeFirstCta: 'पहले आवाज़ ट्रांसक्राइब करें',
      statusUploading: 'साक्ष्य सुरक्षित रूप से अपलोड हो रहा है...',
      statusTranscribing: 'वॉयस नोट ट्रांसक्राइब हो रहा है...',
      statusTranscriptReady: 'ट्रांसक्रिप्ट समीक्षा के लिए तैयार',
      statusAnalyzing: 'AI से साक्ष्य का विश्लेषण हो रहा है...',
      statusReady: 'AI ड्राफ्ट समीक्षा के लिए तैयार',
      statusFailed: 'प्रक्रिया विफल रही। कृपया पुनः प्रयास करें।',
      retryCta: 'पुनः प्रयास करें',
      transcriptGateHeading: 'वॉयस ट्रांसक्रिप्ट की समीक्षा करें',
      transcriptGateHint: 'AI विश्लेषण चलाने या दोबारा चलाने से पहले गलत सुने गए दिल्ली एनसीआर सड़कों या लैंडमार्क के नाम सुधार लें।',
      detectedLanguageTemplate: 'पहचानी गई भाषा: {language}',
      reanalyzeCta: 'पुनः विश्लेषण करें',
      mismatchBannerTitle: 'फोटो और विवरण अलग समस्याएं बता रहे हैं',
      mismatchBannerBody: 'जमा करने से पहले कृपया श्रेणी और संलग्न फोटो की जांच कर लें। यह केवल सलाहकार चेतावनी है।',
      editableFieldsHeading: 'संपादन योग्य AI विवरण',
      titleEnLabel: 'मानकीकृत शीर्षक (English)',
      summaryEnLabel: 'मानकीकृत सारांश (English)',
      originalLanguageLabel: 'मूल भाषा',
      agencyLabel: 'सुझाई गई एजेंसी (सलाहकार)',
      advisoryInsightsHeading: 'सलाहकार AI संकेत',
      subcategoryLabel: 'उप-श्रेणी',
      urgencyRationaleLabel: 'तात्कालिकता का कारण',
      landmarksLabel: 'लैंडमार्क संकेत',
      actionabilityLabel: 'कार्रवाई योग्यता',
      consistencyLabel: 'फोटो–टेक्स्ट संगति',
      actionabilityValues: {
        actionable: 'कार्रवाई योग्य',
        needs_clarification: 'स्पष्टीकरण आवश्यक',
        non_actionable: 'कार्रवाई योग्य नहीं',
      },
      provenanceVerified: 'AI सत्यापित',
      provenanceDemoFallback: 'डेमो फ़ॉलबैक',
      confidenceTemplate: '{percent}% विश्वास स्तर',
      whyButton: 'क्यों?',
      provenanceTitle: 'AI स्रोत विवरण',
      modelIdLabel: 'मॉडल ID',
      promptVersionLabel: 'प्रॉम्प्ट संस्करण',
      modeLabel: 'निष्पादन मोड',
      factorsLabel: 'मुख्य कारण',
      humanEditedLabel: 'निवासी द्वारा संपादित',
      noHumanEdits: 'कोई नहीं',
      reviewSummaryHeading: 'अपनी रिपोर्ट की समीक्षा करें',
      privacyHeading: 'सार्वजनिक नाम गोपनीयता',
      hideNameHint: 'सार्वजनिक समस्या पृष्ठों और टाइमलाइन पर आपका नाम छिपा रहेगा जबकि रिपोर्ट सत्यापित रहेगी।',
      publicPreviewLabel: 'सार्वजनिक रूप से दिखेगा',
      verifiedResidentLabel: 'सत्यापित निवासी',
      submitCta: 'नागरिक रिपोर्ट जमा करें',
      submittingLabel: 'रिपोर्ट जमा हो रही है...',
      successHeading: 'रिपोर्ट सफलतापूर्वक जमा हो गई',
      successBody: 'आपका साक्ष्य अब पारदर्शी जवाबदेही टाइमलाइन के साथ एक मुख्य नागरिक रिकॉर्ड से जुड़ गया है।',
      viewIssueTimelineCta: 'इशू टाइमलाइन देखें',
      goToDashboardCta: 'डैशबोर्ड पर जाएं',
      reportAnotherCta: 'दूसरी समस्या रिपोर्ट करें',
      dupCheckingLabel: 'पास की समान समस्याओं की जांच हो रही है...',
      dupCheckUnavailable:
        'समान समस्याओं की जांच अभी उपलब्ध नहीं है। आप फिर भी अपनी रिपोर्ट जमा कर सकते हैं।',
      dupPromptHeading: 'पास में मिलती-जुलती समस्या मिली',
      dupPromptSubheading:
        'एक मुख्य रिकॉर्ड मजबूत करने के लिए पुष्टि कर अपना साक्ष्य जोड़ें, या अलग से दर्ज करें।',
      dupAutoLinkNoticeTitle: 'सटीक समान समस्या मिली',
      dupAutoLinkNoticeBody:
        'जमा करने पर आपका साक्ष्य इस नजदीकी रिकॉर्ड से स्वतः जुड़ जाएगा। आप बाद में इसे अलग कर सकते हैं।',
      dupDistanceTemplate: '{meters} m दूर',
      dupMatchScoreTemplate: '{percent}% मिलान',
      dupFactorSameCategory: 'एक ही श्रेणी',
      dupFactorTextMatchTemplate: '{percent}% टेक्स्ट मिलान',
      dupFactorGeoFallback: 'स्थान व श्रेणी मिलान',
      dupConfirmAttachCta: '+1 पुष्टि करें और साक्ष्य जोड़ें',
      dupSubmitSeparateCta: 'अलग समस्या के रूप में जमा करें',
      dupAutoLinkedSuccessHeading: 'साक्ष्य मौजूदा मुख्य समस्या से जुड़ गया',
      dupAutoLinkedSuccessBody:
        'आपके साक्ष्य ने नीचे दिए गए सत्यापित रिकॉर्ड को मजबूत किया है। कोई डुप्लिकेट टिकट नहीं बना।',
      dupAttachedSuccessHeading: 'पुष्टि हुई और साक्ष्य जुड़ गया',
      dupUndoPrompt: 'यह अलग समस्या है? अलग से जमा करें',
      dupUndoingLabel: 'अलग समस्या के रूप में सहेजा जा रहा है...',
      dupUndoSuccess: 'आपका साक्ष्य नई अलग समस्या में स्थानांतरित कर दिया गया।',
    },
    issueTimeline: {
      canonicalIdLabel: 'मुख्य ID',
      advisoryRoutingLabel: 'सलाहकार क्षेत्राधिकार रूटिंग',
      targetSlaTemplate: 'लक्षित SLA: {window}',
      evidenceCountLabel: 'साक्ष्य संख्या',
      confirmCountLabel: 'पुष्टियाँ',
      uniqueReportersLabel: 'अद्वितीय नागरिक',
      priorityIndexLabel: 'प्राथमिकता सूचकांक',
      viewOnMapCta: 'सिविक मैप पर देखें',
      open311Open: 'खुला',
      open311Closed: 'बंद',
      statusMerged: 'मर्ज की गई',
      statusRejected: 'अस्वीकृत',
      severityTemplate: 'गंभीरता {severity}/5',
      updatedIstLabel: 'अपडेट',
      backToMapLabel: 'इंटेलिजेंस मैप पर लौटें',
      mergedBannerTitle: 'यह रिपोर्ट एक मुख्य समस्या में जोड़ दी गई है',
      mergedBannerBody:
        'पूर्ण पारदर्शिता के लिए इसका इतिहास नीचे सुरक्षित है। लाइव अपडेट और जवाबदेही कार्रवाई मुख्य रिकॉर्ड पर देखें।',
      mergedBannerCta: 'मुख्य समस्या देखें',
      filtersHeading: 'टाइमलाइन घटनाएं फ़िल्टर करें',
      filterAll: 'सभी',
      filterEvidence: 'साक्ष्य',
      filterAi: 'AI निर्णय',
      filterAccountability: 'जवाबदेही कार्रवाई',
      sortOldest: 'सबसे पुराना पहले',
      sortNewest: 'सबसे नया पहले',
      emptyFilteredHeading: 'इस श्रेणी में कोई घटना नहीं है',
      emptyFilteredBody:
        'चुने गए फ़िल्टर से कोई सार्वजनिक टाइमलाइन प्रविष्टि मेल नहीं खाती। पूरा रिकॉर्ड देखने के लिए सभी चुनें।',
      resetFilterCta: 'सभी घटनाएं दिखाएं',
      emptyTimelineHeading: 'अभी कोई सार्वजनिक टाइमलाइन घटना नहीं है',
      emptyTimelineBody:
        'दर्ज होते ही सार्वजनिक साक्ष्य, AI निर्णय और जवाबदेही अपडेट यहाँ दिखाई देंगे।',
      originalToggleLabel: 'मूल HI/Hinglish',
      normalizedToggleLabel: 'मानकीकृत EN',
      sideBySideHint: 'साथ-साथ तुलना',
      photoAttachedBadge: 'फोटो साक्ष्य संलग्न',
      audioTranscriptLabel: 'वॉयस ट्रांसक्रिप्ट',
      reopenedHighlightBadge: 'पुनः खोली गई',
      aiDecisionLabel: 'AI निर्णय',
      humanReviewedBadge: 'मानव-समीक्षित',
      overrideNoteLabel: 'समीक्षा टिप्पणी',
      statusTransitionTemplate: '{from} → {to}',
      evidenceSummaryLabel: 'साक्ष्य सारांश',
      linkedMediaHeading: 'संलग्न साक्ष्य मीडिया',
      confirmFollowCta: '+1 पुष्टि / फॉलो करें',
      followingUnfollowCta: 'फॉलो कर रहे हैं — हटाएं',
      confirmingLabel: 'पुष्टि अपडेट हो रही है...',
      signInToConfirmCta: '+1 पुष्टि / फॉलो करें',
      confirmSuccessToast: 'आपकी पुष्टि जुड़ गई। अब आप इस समस्या को फॉलो कर रहे हैं।',
      unconfirmSuccessToast: 'आपकी पुष्टि इस समस्या से हटा दी गई।',
      confirmErrorToast: 'अभी पुष्टि अपडेट नहीं हो सकी। कृपया पुनः प्रयास करें।',
      confirmUnavailableMerged: 'पुष्टियाँ मुख्य लक्षित समस्या पर ट्रैक की जाती हैं।',
      resolutionProofHeading: 'समाधान प्रमाण',
      resolutionNoteLabel: 'समाधान टिप्पणी',
      resolvedAtLabel: 'समाधान समय',
      resolutionVerifiedRoleLabel: 'सत्यापनकर्ता',
      timelineCardHeading: 'जवाबदेही टाइमलाइन',
      evidenceGalleryHeadingTemplate: 'साक्ष्य ({count})',
      issueDetailsHeading: 'समस्या विवरण',
      photoPreviewTitle: 'साक्ष्य प्रीव्यू',
      noPublicPhotosNote: 'अभी कोई सार्वजनिक फोटो संलग्न नहीं है।',
      reopenButtonCta: 'अभी ठीक नहीं हुई — पुनः खोलें',
      reopenDialogTitle: 'अभी ठीक नहीं हुई — समस्या पुनः खोलें',
      reopenDialogDescription:
        'बताएं कि इस समस्या पर अभी भी ध्यान क्यों ज़रूरी है। पुनः खोलने से स्थिति खुली हो जाती है और सार्वजनिक टाइमलाइन पर नया साक्ष्य दर्ज होता है।',
      reopenNoteLabel: 'पुनः खोलने का कारण',
      reopenNotePlaceholder:
        'बताएं कि स्थल पर क्या ठीक नहीं हुआ, क्या सुरक्षा जोखिम है या आपने क्या देखा...',
      reopenNoteHint: 'न्यूनतम 10 अक्षर, अधिकतम 1000 अक्षर।',
      reopenPhotoLabel: 'प्रमाण फोटो (वैकल्पिक)',
      reopenPhotoHint:
        'JPEG, PNG या WebP। अपलोड से पहले EXIF मेटाडेटा स्वतः हटा दिया जाता है (अधिकतम 5 MB)।',
      reopenPhotoRemove: 'फोटो हटाएं',
      reopenPhotoReadyTemplate: 'तैयार ({sizeKb} KB, EXIF हटाया गया)',
      reopenSubmitCta: 'पुनः खोलने का अनुरोध जमा करें',
      reopenSubmittingLabel: 'समस्या पुनः खोली जा रही है...',
      reopenCancelCta: 'रद्द करें',
      reopenSuccessToast: 'समस्या पुनः खोल दी गई और सार्वजनिक टाइमलाइन पर दर्ज हुई।',
      reopenConflictToast:
        'किसी अन्य उपयोगकर्ता ने इस समस्या को अपडेट किया है। ताज़ा रिकॉर्ड लोड हो रहा है — कृपया पुनः प्रयास करें।',
      reopenForbiddenNotice:
        'केवल रिपोर्ट लेखक, समस्या की पुष्टि करने वाले नागरिक या मॉडरेटर ही समाधान हुई समस्या को पुनः खोल सकते हैं।',
      reopenSignInPrompt: 'यदि समस्या ठीक नहीं हुई है तो पुनः खोलने के लिए साइन इन करें',
      reopenNoteError: 'कृपया 10 से 1000 अक्षरों के बीच कारण लिखें कि समस्या ठीक क्यों नहीं हुई।',
      reopenPhotoError: 'चुनी गई फोटो प्रोसेस नहीं हो सकी। कृपया 5 MB से छोटी मान्य JPEG, PNG या WebP फोटो चुनें।',
      notFoundHeading: 'नागरिक समस्या नहीं मिली',
      notFoundBody:
        'यह मुख्य समस्या ID मौजूद नहीं है या सार्वजनिक रूप से उपलब्ध नहीं है। सक्रिय दिल्ली एनसीआर रिकॉर्ड देखने के लिए इंटेलिजेंस मैप पर जाएं।',
      notFoundCta: 'इंटेलिजेंस मैप देखें',
      errorHeading: 'समस्या टाइमलाइन लोड नहीं हो सकी',
      errorBody:
        'अभी साक्ष्य-से-जवाबदेही रिकॉर्ड प्राप्त नहीं हो सका। कृपया पुनः प्रयास करें या इंटेलिजेंस मैप पर लौटें।',
      retryCta: 'टाइमलाइन पुनः लोड करें',
      loadingLabel: 'साक्ष्य-से-जवाबदेही टाइमलाइन लोड हो रही है...',
    },
    moderator: {
      pageTitle: 'मॉडरेटर ट्राइएज कार्यस्थान',
      roleBadge: 'मॉडरेटर',
      subtitle:
        'दर्ज नागरिक समस्याओं की समीक्षा करें, डुप्लिकेट समूह सुलझाएं, ऑडिट टिप्पणी के साथ AI वर्गीकरण सुधारें और समाधान प्रमाण सत्यापित करें।',
      refreshButton: 'कतार रीफ़्रेश करें',
      refreshingLabel: 'रीफ़्रेश हो रहा है...',
      errorHeading: 'मॉडरेटर कतार रीफ़्रेश नहीं हो सकी',
      errorBody:
        'अभी ताज़ा ट्राइएज कतार प्राप्त नहीं हो सकी। सर्वर से ताज़ा डेटा लोड करने के लिए पुनः प्रयास करें।',
      retryCta: 'कतार पुनः लोड करें',
      conflictToast:
        'यह समस्या एक साथ किसी अन्य उपयोगकर्ता द्वारा अपडेट हुई। ताज़ा कतार लोड की जा रही है...',
      accessDeniedBadge: '403 अनुमति नहीं',
      accessDeniedTitle: 'मॉडरेटर अनुमति आवश्यक है',
      accessDeniedBody:
        'आपके वर्तमान खाते को मॉडरेटर ट्राइएज कार्यस्थान खोलने की अनुमति नहीं है। अपने नागरिक डैशबोर्ड पर लौटें या सार्वजनिक इंटेलिजेंस मैप देखें।',
      backToDashboardCta: 'डैशबोर्ड पर लौटें',
      openMapCta: 'सिविक मैप खोलें',
      kpis: {
        needsVerification: 'सत्यापन आवश्यक',
        needsVerificationHint: 'दर्ज व समीक्षाधीन मामले',
        needsVerificationTooltip:
          'दर्ज या समीक्षाधीन स्थिति में सक्रिय मुख्य समस्याएं जिन्हें मॉडरेटर जांच की आवश्यकता है।',
        duplicateReview: 'डुप्लिकेट समीक्षा',
        duplicateReviewHint: 'लंबित संभावित जोड़े',
        duplicateReviewTooltip:
          'भौगोलिक दूरी और बहुभाषी समानता के आधार पर चिह्नित संभावित डुप्लिकेट जोड़े।',
        reopened: 'पुनः खोली गई',
        reopenedHint: 'अभी ठीक नहीं के रूप में चिह्नित',
        reopenedTooltip:
          'वे समस्याएं जिन्हें समाधान के बाद नागरिकों ने दोबारा खोला क्योंकि समस्या बनी हुई थी।',
        highSeverity: 'उच्च गंभीरता',
        highSeverityHint: 'S4–S5 वाली खुली समस्याएं',
        highSeverityTooltip:
          'गंभीरता स्तर 4 या 5 वाली सभी खुली मुख्य समस्याएं जिन्हें प्राथमिकता चाहिए।',
      },
      tabs: {
        needsVerification: 'सत्यापन आवश्यक',
        duplicateReview: 'डुप्लिकेट समीक्षा',
        reopened: 'पुनः खोली गई',
        highSeverity: 'उच्च गंभीरता',
        mergedHistory: 'मर्ज इतिहास',
      },
      filters: {
        searchLabel: 'कतार खोजें',
        searchPlaceholder: 'शीर्षक, क्षेत्र, वार्ड या समस्या ID खोजें...',
        categoryLabel: 'श्रेणी',
        allCategories: 'सभी श्रेणियाँ',
        jurisdictionLabel: 'क्षेत्राधिकार',
        allJurisdictions: 'सभी क्षेत्राधिकार',
        resetFilters: 'फ़िल्टर रीसेट करें',
        showingTemplate: 'कुल {total} में से {shown}',
      },
      actions: {
        reviewIssue: 'समस्या की समीक्षा',
        openTimeline: 'टाइमलाइन खोलें',
        merge: 'मर्ज करें',
        dismiss: 'खारिज करें',
        dismissing: 'खारिज हो रहा है...',
        unmerge: 'अनमर्ज करें',
        split: 'विभाजित करें',
        verify: 'रिपोर्ट सत्यापित करें',
        verifying: 'सत्यापित हो रहा है...',
        reject: 'अस्वीकार करें',
        rejecting: 'अस्वीकार हो रहा है...',
        saveOverride: 'सुधार सहेजें',
        savingOverride: 'सहेजा जा रहा है...',
        updateStage: 'स्थिति अपडेट करें',
        updatingStage: 'अपडेट हो रहा है...',
        cancel: 'रद्द करें',
        confirm: 'पुष्टि करें',
        inspect: 'जांचें',
        submitting: 'जमा हो रहा है...',
      },
      statuses: {
        reported: 'दर्ज की गई',
        needs_review: 'समीक्षा आवश्यक',
        in_progress: 'प्रगति पर',
        reopened: 'पुनः खोली गई',
        resolved: 'समाधान हो गया',
        merged: 'मर्ज की गई',
        rejected: 'अस्वीकृत',
      },
      open311: {
        open: 'खुला',
        closed: 'बंद',
      },
      counts: {
        evidenceLabel: 'साक्ष्य',
        confirmLabel: 'पुष्टियाँ',
        uniqueReportersLabel: 'नागरिक',
        severityTemplate: 'गंभीरता {severity}/5',
        versionTemplate: 'v{version}',
      },
      duplicate: {
        distanceTemplate: '{meters} m दूर',
        similarityTemplate: '{percent}% समानता',
        combinedScoreTemplate: '{percent}% संयुक्त स्कोर',
        sameCategoryBadge: 'एक ही श्रेणी',
        differentCategoryBadge: 'अलग श्रेणी',
        sourceLabel: 'स्रोत (मर्ज होगा)',
        targetLabel: 'मुख्य लक्षित समस्या',
        swapDirection: 'दिशा बदलें',
        emptyHeading: 'कोई लंबित डुप्लिकेट जोड़ा नहीं',
        emptyBody:
          'वर्तमान फ़िल्टर से मेल खाने वाले सभी संभावित डुप्लिकेट जोड़ों की समीक्षा हो चुकी है।',
        dismissSuccessToast: 'डुप्लिकेट जोड़ा खारिज कर दिया गया।',
        dismissErrorToast: 'डुप्लिकेट जोड़ा खारिज नहीं हो सका। कृपया पुनः प्रयास करें।',
        summaryLabel: 'AI मिलान सारांश',
        spotlightHeading: 'डुप्लिकेट तुलना',
        spotlightMatchTemplate: '{percent}% मिलान · {meters} m दूर',
        spotlightMergeCta: 'मुख्य रिकॉर्ड में मर्ज करें',
        spotlightPagerTemplate: '{total} में से {current}',
        spotlightPrevLabel: 'पिछला डुप्लिकेट जोड़ा',
        spotlightNextLabel: 'अगला डुप्लिकेट जोड़ा',
        spotlightPinButton: 'तुलना करें',
        spotlightPinnedBadge: 'पिन किया गया',
        spotlightSourceShort: 'स्रोत',
        spotlightTargetShort: 'मुख्य',
        spotlightEmptyHeading: 'कोई डुप्लिकेट लंबित नहीं',
        spotlightEmptyBody:
          'वर्तमान फ़िल्टर से मेल खाने वाला कोई डुप्लिकेट जोड़ा समीक्षा के लिए लंबित नहीं है।',
      },
      mergeDialog: {
        title: 'डुप्लिकेट समस्या मर्ज करें',
        description:
          'स्रोत समस्या को मुख्य लक्षित रिकॉर्ड में समेकित करें। सभी साक्ष्य, रिपोर्ट और पुष्टियाँ उलटने योग्य स्नैपशॉट के साथ सुरक्षित रहती हैं।',
        directionLabel: 'मर्ज दिशा',
        sourceBadge: 'स्रोत (मर्ज होगा)',
        targetBadge: 'मुख्य लक्ष्य',
        nonDestructiveNote:
          'शून्य साक्ष्य विलोपन: पूर्ण पूर्व-परिवर्तन स्नैपशॉट सहेजा जाता है ताकि इसे मर्ज इतिहास से वापस अलग किया जा सके।',
        reasonLabel: 'मर्ज का कारण',
        reasonPlaceholder:
          'बताएं कि ये दोनों रिकॉर्ड एक ही भौतिक नागरिक समस्या से कैसे संबंधित हैं...',
        reasonHint: 'ऑडिट जवाबदेही के लिए न्यूनतम 10 अक्षर अनिवार्य हैं।',
        charCountTemplate: '{count} / {min}+ अक्षर',
        submitCta: 'मर्ज की पुष्टि करें',
        successToast: 'समस्याएं मर्ज हो गईं और दोनों टाइमलाइन पर दर्ज हुईं।',
        errorFallback: 'समस्याएं मर्ज नहीं हो सकीं। कृपया जांचकर पुनः प्रयास करें।',
        invalidTargetError: 'दिशा बदलने के लिए दोनों समस्याएं सक्रिय होनी चाहिए।',
      },
      unmergeDialog: {
        title: 'मर्ज उलटें (अनमर्ज)',
        description:
          'सहेजे गए स्नैपशॉट की मदद से मर्ज की गई स्रोत समस्या, उसके मूल साक्ष्य और पुष्टि अंतर को पुनर्स्थापित करें।',
        snapshotHeading: 'पूर्व-परिवर्तन स्नैपशॉट सारांश',
        sourceToTargetLabel: 'संबंध',
        movedEvidenceCountTemplate: '{count} स्थानांतरित साक्ष्य',
        previousSourceStatusLabel: 'स्रोत की पिछली स्थिति',
        confirmDeltaLabel: 'पुष्टि अंतर',
        reasonLabel: 'अनमर्ज का कारण',
        reasonPlaceholder:
          'बताएं कि इन रिपोर्टों को अलग मुख्य समस्याओं में क्यों बहाल किया जा रहा है...',
        reasonHint: 'ऑडिट जवाबदेही के लिए न्यूनतम 10 अक्षर अनिवार्य हैं।',
        charCountTemplate: '{count} / {min}+ अक्षर',
        submitCta: 'अनमर्ज की पुष्टि करें',
        successToast: 'मर्ज उलट दिया गया और प्रतिपूरक टाइमलाइन घटनाएं दर्ज हुईं।',
        errorFallback: 'यह मर्ज उलटा नहीं जा सका। कृपया पुनः प्रयास करें।',
      },
      splitDialog: {
        title: 'साक्ष्य को नई मुख्य समस्या में विभाजित करें',
        description:
          'नई स्वतंत्र मुख्य समस्या बनाने के लिए चुनिंदा साक्ष्य चुनें। मूल रिकॉर्ड पर कम से कम 1 साक्ष्य रहना अनिवार्य है।',
        checklistHeading: 'स्थानांतरित करने के लिए साक्ष्य चुनें',
        checklistHint:
          'हर स्थानांतरित साक्ष्य का मूल पाठ, मीडिया लिंक और भाषा मेटाडेटा सुरक्षित रहता है।',
        selectedCountTemplate: '{count} स्थानांतरित करने हेतु चुने गए',
        remainingCountTemplate: 'स्रोत पर {count} शेष',
        keepAtLeastOneWarning:
          'मूल मुख्य समस्या पर कम से कम 1 साक्ष्य रखना अनिवार्य है।',
        selectAtLeastOneWarning: 'विभाजित करने के लिए कम से कम 1 साक्ष्य चुनें।',
        newIssueTitleLabel: 'नई मुख्य समस्या का शीर्षक',
        newIssueTitlePlaceholder:
          'अलग की गई नागरिक समस्या के लिए स्पष्ट शीर्षक लिखें...',
        newIssueTitleHint: 'न्यूनतम 5 अक्षर।',
        reasonLabel: 'विभाजन का कारण',
        reasonPlaceholder:
          'बताएं कि चुने गए साक्ष्य अलग स्थान या समस्या से क्यों संबंधित हैं...',
        reasonHint: 'ऑडिट जवाबदेही के लिए न्यूनतम 10 अक्षर अनिवार्य हैं।',
        charCountTemplate: '{count} / {min}+ अक्षर',
        submitCta: 'विभाजन की पुष्टि करें',
        successToast:
          'साक्ष्य नई मुख्य समस्या में विभाजित हुआ और टाइमलाइन घटनाएं दर्ज हुईं।',
        errorFallback: 'साक्ष्य विभाजित नहीं किया जा सका। कृपया पुनः प्रयास करें।',
      },
      triageSheet: {
        title: 'समस्या ट्राइएज और जवाबदेही',
        subtitle:
          'साक्ष्य सत्यापित करें, AI अनुमान को सुरक्षित रूप से सुधारें या Open311 टिप्पणियों के साथ स्थिति आगे बढ़ाएं।',
        provenanceHeading: 'नवीनतम AI वर्गीकरण',
        noProvenanceNote: 'अभी कोई AI वर्गीकरण स्रोत दर्ज नहीं है।',
        quickActionsHeading: 'सत्यापन कार्रवाई',
        splitHintDisabled: 'विभाजन के लिए कम से कम 2 साक्ष्य आवश्यक हैं।',
        rejectPanelHeading: 'समस्या रिपोर्ट अस्वीकार करें',
        rejectReasonLabel: 'अस्वीकृति का कारण',
        rejectReasonPlaceholder:
          'बताएं कि यह रिपोर्ट अमान्य या नागरिक दायरे से बाहर क्यों है...',
        rejectReasonHint: 'न्यूनतम 10 अक्षर। मूल साक्ष्य कभी नहीं हटाए जाते।',
        verifySuccessToast: 'रिपोर्ट सत्यापित हुई और टाइमलाइन पर दर्ज हुई।',
        rejectSuccessToast: 'समस्या सार्वजनिक टिप्पणी के साथ अस्वीकृत व बंद की गई।',
        overrideHeading: 'AI श्रेणी और गंभीरता सुधार',
        overrideAuditNote:
          'मूल AI आउटपुट JSON ऑडिट के लिए सुरक्षित रहता है। आपका सुधार सार्वजनिक "क्यों?" पॉपओवर में मानव-समीक्षित टिप्पणी के रूप में दिखेगा।',
        overrideCategoryLabel: 'श्रेणी',
        overrideSeverityLabel: 'गंभीरता (1–5)',
        overrideNoteLabel: 'सुधार टिप्पणी',
        overrideNotePlaceholder:
          'बताएं कि श्रेणी या गंभीरता क्यों बदली जा रही है...',
        overrideNoteHint: 'न्यूनतम 5 अक्षर।',
        overrideSuccessToast:
          'मूल मॉडल आउटपुट बदले बिना AI सुधार सहेजा गया।',
        stageHeading: 'जीवनचक्र चरण और समाधान',
        nextStatusLabel: 'अगला चरण',
        statusNoteLabel: 'Open311 स्थिति टिप्पणी',
        statusNotePlaceholder:
          'फ़ील्ड कार्रवाई, एजेंसी रूटिंग अपडेट या समाधान सत्यापन दर्ज करें...',
        statusNoteHint: 'न्यूनतम 5 अक्षर।',
        noTransitionsAvailable:
          'मर्ज की गई समस्या के लिए कोई चरण परिवर्तन उपलब्ध नहीं है।',
        stageSuccessToast: 'चरण अपडेट हुआ और टाइमलाइन घटना जोड़ी गई।',
        actionErrorFallback:
          'यह मॉडरेशन कार्रवाई पूरी नहीं हो सकी। कृपया पुनः प्रयास करें।',
        evidencePreviewHeading: 'संलग्न साक्ष्य आइटम',
        privatePhotoLabel: 'निजी अपलोड की गई फोटो',
      },
      closingPhoto: {
        attachLabel: 'समाधान प्रमाण फोटो (वैकल्पिक)',
        attachHint:
          'JPEG, PNG या WebP। अपलोड से पहले EXIF मेटाडेटा स्वतः हटाया जाता है और सलाहकार AI जांच चलती है।',
        checkingLabel: 'सलाहकार समाधान फोटो जांच चल रही है...',
        uploadingLabel: 'प्रमाण फोटो संपीड़ित व अपलोड हो रही है...',
        consistentTitle: 'सलाहकार जांच: फोटो संगत पाई गई',
        consistentSubtitle:
          'कोई दृश्य चेतावनी नहीं मिली। आप टिप्पणी के साथ समाधान दर्ज कर सकते हैं।',
        warningTitle: 'सलाहकार चेतावनी — मानव समीक्षा सुझाई जाती है',
        warningSubtitle:
          'AI ने इस समाधान फोटो में संभावित जोखिम चिह्नित किया है। यह जांच अवरोधक नहीं है — समीक्षा के बाद आप समाधान दर्ज कर सकते हैं।',
        removePhoto: 'फोटो हटाएं',
        uploadError:
          'यह फोटो संपीड़ित या अपलोड नहीं हो सकी। कृपया 5 MB से छोटी मान्य JPEG, PNG या WebP फोटो चुनें।',
        checkError:
          'सलाहकार AI फोटो जांच अभी उपलब्ध नहीं है। आप फिर भी टिप्पणी के साथ समाधान दर्ज कर सकते हैं।',
        readyTemplate: 'अपलोड हुई ({sizeKb} KB, EXIF हटाया गया)',
        flags: {
          blank_or_dark: 'खाली या बहुत अंधेरी फोटो',
          recycled_or_duplicate: 'पुनः उपयोग की गई या डुप्लिकेट फोटो',
          location_mismatch: 'स्थान मेल नहीं खाता',
          category_mismatch: 'श्रेणी मेल नहीं खाती',
          low_clarity: 'कम स्पष्टता / धुंधली',
        },
      },
      mergedHistory: {
        activeBadge: 'सक्रिय मर्ज',
        reversedBadge: 'उलटा गया',
        movedEvidenceTemplate: '{count} साक्ष्य स्थानांतरित',
        confirmDeltaTemplate: '+{count} पुष्टि अंतर',
        previousStatusTemplate: 'पिछली स्थिति: {status}',
        mergedByTemplate: '{actor} द्वारा मर्ज',
        reversedByTemplate: '{actor} द्वारा अनमर्ज',
        reasonLabel: 'कारण',
        emptyHeading: 'कोई मर्ज इतिहास रिकॉर्ड नहीं',
        emptyBody: 'वर्तमान खोज या फ़िल्टर से कोई मर्ज इतिहास मेल नहीं खाता।',
      },
      emptyStates: {
        needsVerificationHeading: 'सत्यापन कतार खाली है',
        needsVerificationBody:
          'सक्रिय फ़िल्टर से कोई दर्ज या समीक्षाधीन समस्या मेल नहीं खाती।',
        reopenedHeading: 'कोई पुनः खोली गई समस्या नहीं',
        reopenedBody:
          'वर्तमान में कोई भी समाधान की गई समस्या पुनः खोली गई नहीं है।',
        highSeverityHeading: 'कोई खुली उच्च गंभीरता समस्या नहीं',
        highSeverityBody:
          'सक्रिय फ़िल्टर से S4 या S5 गंभीरता वाली कोई समस्या मेल नहीं खाती।',
        filteredHeading: 'आपके सक्रिय फ़िल्टर से कोई रिकॉर्ड मेल नहीं खाता',
        filteredBody:
          'खोज शब्द हटाएं या श्रेणी व क्षेत्राधिकार फ़िल्टर रीसेट करें।',
      },
      issueMeta: {
        reopenedBadge: 'पुनः खोली गई',
        highSeverityBadge: 'उच्च गंभीरता',
        mergedIntoTemplate: '{target} में मर्ज',
      },
    },
  },
};
