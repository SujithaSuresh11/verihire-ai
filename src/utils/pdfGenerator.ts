import { jsPDF } from 'jspdf';
import { AssessmentResult } from '../types';
import { db } from '../firebase';
import { analyzeGitHubProfile } from './githubAnalyzer';
import { buildTimeline } from './timelineAnalyzer';
import { calculateAIHiringScore } from './xrayAnalyzer';
import { calculateDynamicRecommendation } from './recommendationEngine';

export function downloadAssessmentReportPDF(candidateName: string, result: AssessmentResult) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 20;
  const contentWidth = pageWidth - (margin * 2); // 170 mm
  let y = 20;

  // Colors matching the modern VeriHire dashboard
  const primaryRGB = [79, 70, 229]; // Indigo
  const secondaryRGB = [15, 23, 42]; // Slate 900
  const textDarkRGB = [51, 65, 85]; // Slate 700
  const textLightRGB = [100, 116, 139]; // Slate 500
  const borderRGB = [226, 232, 240]; // Slate 200
  const emeraldRGB = [16, 185, 129]; // Emerald
  const amberRGB = [245, 158, 11]; // Amber
  const roseRGB = [239, 68, 68]; // Rose

  // Resolve candidate details
  let foundDoc: any = null;
  let candidateId = '';

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('vh_resume_analyses_')) {
      const stored = localStorage.getItem(key);
      if (stored) {
        try {
          const analyses = JSON.parse(stored);
          const match = analyses.find((a: any) => a.id === result.resumeId);
          if (match) {
            foundDoc = match;
            candidateId = key.replace('vh_resume_analyses_', '');
            break;
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }

  if (!foundDoc) {
    const users = db.getUsers();
    for (const u of users) {
      const analyses = db.getResumeAnalyses(u.uid);
      const match = analyses.find(a => a.id === result.resumeId);
      if (match) {
        foundDoc = match;
        candidateId = u.uid;
        break;
      }
    }
  }

  if (!candidateId && result.resumeId) {
    const users = db.getUsers();
    const userMatch = users.find(u => u.uid === result.resumeId);
    if (userMatch) {
      candidateId = userMatch.uid;
      const analyses = db.getResumeAnalyses(candidateId);
      if (analyses && analyses.length > 0) {
        foundDoc = analyses[0];
      }
    }
  }

  if (!candidateId && candidateName) {
    const users = db.getUsers();
    const userMatch = users.find(u => u.displayName.toLowerCase() === candidateName.toLowerCase());
    if (userMatch) {
      candidateId = userMatch.uid;
      const analyses = db.getResumeAnalyses(candidateId);
      if (analyses && analyses.length > 0) {
        foundDoc = analyses[0];
      }
    }
  }

  const parsed = foundDoc?.parsedInfo;
  const allAnalyses = db.getAnalyses();
  const selectedAnalysis = allAnalyses.find((a: any) => a.candidateId === candidateId || a.id === result.resumeId);
  const claims = db.getResumeXRays(result.resumeId) || [];
  
  const githubUrl = parsed?.github;
  const hasGithub = githubUrl && githubUrl !== 'Not Available' && githubUrl.trim() !== '';
  const githubAnalysis = hasGithub ? analyzeGitHubProfile(githubUrl, parsed?.technicalSkills || []) : null;

  const candidateProfile = candidateId ? db.getCandidateProfile(candidateId) : null;
  const parsedInfo = foundDoc?.parsedInfo;
  
  const usersList = db.getUsers();
  const dbUser = usersList.find(u => u.uid === candidateId || u.displayName?.toLowerCase() === candidateName?.toLowerCase());

  const isVal = (v: any): boolean => {
    if (v === null || v === undefined) return false;
    const s = String(v).trim().toLowerCase();
    return s !== '' && s !== 'not available' && s !== 'n/a' && s !== 'not provided' && s !== 'undefined' && s !== 'null';
  };

  const formatExperienceList = (exp: any[]) => {
    return exp.map(e => {
      const role = e.jobRole || '';
      const company = e.companyName || '';
      const duration = e.duration ? ` (${e.duration})` : '';
      if (role && company) return `${role} at ${company}${duration}`;
      return role || company;
    }).filter(Boolean).join(', ');
  };

  const formatEducationList = (edu: any[]) => {
    return edu.map(e => {
      const degree = e.degree || '';
      const college = e.collegeName || '';
      const year = e.graduationYear ? ` (${e.graduationYear})` : '';
      if (degree && college) return `${degree} from ${college}${year}`;
      return degree || college;
    }).filter(Boolean).join(', ');
  };

  // 1. Full Name
  let resolvedFullName = "Not Provided";
  if (candidateProfile && isVal(candidateProfile.fullName)) {
    resolvedFullName = candidateProfile.fullName;
  } else if (parsedInfo && isVal(parsedInfo.fullName)) {
    resolvedFullName = parsedInfo.fullName;
  } else if (isVal(candidateName)) {
    resolvedFullName = candidateName;
  } else if (dbUser && isVal(dbUser.displayName)) {
    resolvedFullName = dbUser.displayName;
  } else if (selectedAnalysis && isVal(selectedAnalysis.candidateName)) {
    resolvedFullName = selectedAnalysis.candidateName;
  }

  // 2. Candidate ID
  let resolvedCandidateId = "Not Provided";
  if (candidateProfile && isVal(candidateProfile.uid)) {
    resolvedCandidateId = candidateProfile.uid;
  } else if (foundDoc && isVal(foundDoc.userId)) {
    resolvedCandidateId = foundDoc.userId;
  } else if (dbUser && isVal(dbUser.uid)) {
    resolvedCandidateId = dbUser.uid;
  } else if (selectedAnalysis && isVal(selectedAnalysis.candidateId)) {
    resolvedCandidateId = selectedAnalysis.candidateId;
  } else if (isVal(result.resumeId)) {
    resolvedCandidateId = result.resumeId;
  }

  // 3. Email Address
  let resolvedEmail = "Not Provided";
  if (parsedInfo && isVal(parsedInfo.email)) {
    resolvedEmail = parsedInfo.email;
  } else if (dbUser && isVal(dbUser.email)) {
    resolvedEmail = dbUser.email;
  }

  // 4. Phone Number
  let resolvedPhone = "Not Provided";
  if (parsedInfo && isVal(parsedInfo.phone)) {
    resolvedPhone = parsedInfo.phone;
  }

  // 5. Job Role / Target Role
  let resolvedJobRole = "Not Provided";
  if (candidateProfile && isVal(candidateProfile.headline)) {
    resolvedJobRole = candidateProfile.headline;
  } else if (selectedAnalysis && isVal(selectedAnalysis.jobTitle)) {
    resolvedJobRole = selectedAnalysis.jobTitle;
  } else if (parsedInfo && parsedInfo.experience && parsedInfo.experience.length > 0 && isVal(parsedInfo.experience[0].jobRole)) {
    resolvedJobRole = parsedInfo.experience[0].jobRole;
  }

  // 6. Experience
  let resolvedExperience = "Not Provided";
  if (candidateProfile && candidateProfile.experienceYears !== undefined && candidateProfile.experienceYears > 0) {
    resolvedExperience = `${candidateProfile.experienceYears} Years`;
    if (parsedInfo && parsedInfo.experience && parsedInfo.experience.length > 0) {
      const detail = formatExperienceList(parsedInfo.experience);
      if (detail) {
        resolvedExperience += ` - ${detail}`;
      }
    }
  } else if (parsedInfo && parsedInfo.experience && parsedInfo.experience.length > 0) {
    const detail = formatExperienceList(parsedInfo.experience);
    if (detail) {
      resolvedExperience = detail;
    }
  }

  // 7. Education
  let resolvedEducation = "Not Provided";
  if (candidateProfile && isVal(candidateProfile.education)) {
    resolvedEducation = candidateProfile.education;
  } else if (parsedInfo && parsedInfo.education && parsedInfo.education.length > 0) {
    const detail = formatEducationList(parsedInfo.education);
    if (detail) {
      resolvedEducation = detail;
    }
  }

  // 8. Current Location
  let resolvedLocation = "Not Provided";
  if (candidateProfile && isVal(candidateProfile.location)) {
    resolvedLocation = candidateProfile.location;
  } else if (parsedInfo && isVal(parsedInfo.address)) {
    resolvedLocation = parsedInfo.address;
  }

  // 9. GitHub Profile
  let resolvedGitHub = "Not Provided";
  if (candidateProfile && isVal(candidateProfile.github)) {
    resolvedGitHub = candidateProfile.github;
  } else if (parsedInfo && isVal(parsedInfo.github)) {
    resolvedGitHub = parsedInfo.github;
  }

  // 10. LinkedIn Profile
  let resolvedLinkedIn = "Not Provided";
  if (parsedInfo && isVal(parsedInfo.linkedin)) {
    resolvedLinkedIn = parsedInfo.linkedin;
  } else if (candidateProfile && isVal(candidateProfile.website) && candidateProfile.website.includes('linkedin.com')) {
    resolvedLinkedIn = candidateProfile.website;
  }

  // 11. Resume Upload Date
  let resolvedResumeUploadDate = "Not Provided";
  if (foundDoc && isVal(foundDoc.uploadDate)) {
    resolvedResumeUploadDate = new Date(foundDoc.uploadDate).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  } else if (selectedAnalysis && isVal(selectedAnalysis.analyzedAt)) {
    resolvedResumeUploadDate = new Date(selectedAnalysis.analyzedAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  } else if (dbUser && isVal(dbUser.createdAt)) {
    resolvedResumeUploadDate = new Date(dbUser.createdAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  // 12. Assessment Date
  let resolvedAssessmentDate = "Not Provided";
  if (result && isVal(result.completedDate)) {
    resolvedAssessmentDate = new Date(result.completedDate).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } else if (selectedAnalysis && isVal(selectedAnalysis.analyzedAt)) {
    resolvedAssessmentDate = new Date(selectedAnalysis.analyzedAt).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // 13. Assessment Duration
  let resolvedAssessmentDuration = "Not Provided";
  if (result && result.durationSeconds !== undefined && result.durationSeconds > 0) {
    const mins = Math.floor(result.durationSeconds / 60);
    const secs = result.durationSeconds % 60;
    resolvedAssessmentDuration = `${mins}m ${secs}s`;
  }

  const totalClaims = claims.length;
  const verifiedClaims = claims.filter(c => c.status === 'VERIFIED').length;
  const rejectedClaims = claims.filter(c => c.status === 'REJECTED').length;
  const pendingClaims = claims.filter(c => c.status === 'NEEDS VERIFICATION').length;
  const inconsistentClaims = claims.filter(c => c.status === 'INCONSISTENCY DETECTED').length;
  const needsReviewCount = pendingClaims + inconsistentClaims;
  const averageConfidence = totalClaims > 0 ? Math.round(claims.reduce((sum, c) => sum + c.confidence, 0) / totalClaims) : 0;
  const verificationScore = totalClaims > 0 ? Math.round((verifiedClaims / totalClaims) * 100) : 0;
  const highRiskCount = claims.filter(c => c.riskLevel === 'High').length;
  const mediumRiskCount = claims.filter(c => c.riskLevel === 'Medium').length;

  const fallbackParsedForScore = parsed || {
    fullName: candidateName,
    email: '',
    phone: '',
    address: '',
    linkedin: '',
    github: '',
    portfolio: '',
    technicalSkills: [],
    softSkills: [],
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    internships: [],
    achievements: [],
    languages: []
  };
  const hiringScoreResult = calculateAIHiringScore(claims, fallbackParsedForScore);
  const resumeMatchScore = hiringScoreResult.overallScore;

  const dynamicRec = calculateDynamicRecommendation({
    claims,
    assessmentResult: result,
    githubAnalysis,
    resumeMatchScore
  });

  const hiringRecommendation = dynamicRec.status;
  const recDescription = dynamicRec.description;

  const strengthsList = result.strengths && result.strengths.length > 0 ? result.strengths : ['No distinct strengths recorded.'];
  const weaknessesList = result.weaknesses && result.weaknesses.length > 0 ? result.weaknesses : ['No core technical weaknesses detected.'];

  // Global dynamic calculation for overall score and formula
  const resMatch = selectedAnalysis?.matchScore || 0;
  const assScore = result.overallScore;
  const gitMatch = githubAnalysis ? githubAnalysis.matchScore : null;
  
  let overallHiringScore = 0;
  let formulaStr = "";
  if (gitMatch !== null) {
    overallHiringScore = Math.round((resMatch * 0.3) + (assScore * 0.5) + (gitMatch * 0.2));
    formulaStr = "Composite Weight Formula: 30% Resume Match Score + 50% Technical Assessment Competency + 20% Verified GitHub Open-Source Fit Score.";
  } else {
    overallHiringScore = Math.round((resMatch * 0.4) + (assScore * 0.6));
    formulaStr = "Composite Weight Formula: 40% Resume Match Score + 60% Technical Assessment Competency (GitHub verification omitted due to unavailable profile).";
  }

  // Header drawing function
  const drawHeader = () => {
    // Top border accent
    doc.setFillColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
    doc.rect(0, 0, pageWidth, 5, 'F');

    y = Math.max(y, 15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
    doc.text('VeriHire AI', margin, y);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
    doc.text('SECURE TALENT AUDIT REPORT', margin + 130, y - 1, { align: 'right' });

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
    doc.text('CREDENTIAL SYNCHRONIZATION & AUTHENTICATION MATRIX', margin, y);

    const dateStr = result.completedDate ? new Date(result.completedDate).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }) : new Date().toLocaleDateString();
    doc.text(`Report Date: ${dateStr}`, margin + 130, y - 5, { align: 'right' });

    y += 3;
    doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  };

  // Page checking function
  const checkPage = (heightNeeded: number) => {
    if (y + heightNeeded > 275) {
      doc.addPage();
      y = 15;
      drawHeader();
    }
  };

  // Section header drawing function
  const drawSectionHeader = (numberStr: string, title: string) => {
    checkPage(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
    doc.text(`${numberStr}. ${title.toUpperCase()}`, margin, y);
    y += 3;
    
    doc.setDrawColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
    doc.setLineWidth(0.4);
    doc.line(margin, y, margin + 20, y);
    
    doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
    doc.setLineWidth(0.2);
    doc.line(margin + 20, y, margin + contentWidth, y);
    y += 5;
  };

  // Table row helper
  const drawTableRow = (row: { text: string, width: number, align?: string, textColor?: number[], bold?: boolean }[], isHeader = false) => {
    const splitTexts = row.map((col) => {
      const rawText = col.text || '';
      return doc.splitTextToSize(rawText, col.width - 4);
    });
    
    const maxLines = Math.max(...splitTexts.map(lines => lines.length));
    const rowHeight = (maxLines * 4) + 4;
    
    checkPage(rowHeight);
    
    if (isHeader) {
      doc.setFillColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    } else {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
      doc.rect(margin, y, contentWidth, rowHeight, 'S');
    }
    
    let currentX = margin;
    row.forEach((col, idx) => {
      const lines = splitTexts[idx];
      doc.setFont('helvetica', col.bold || isHeader ? 'bold' : 'normal');
      doc.setFontSize(isHeader ? 7.5 : 7);
      
      if (isHeader) {
        doc.setTextColor(255, 255, 255);
      } else if (col.textColor) {
        doc.setTextColor(col.textColor[0], col.textColor[1], col.textColor[2]);
      } else {
        doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
      }
      
      lines.forEach((line: string, lineIdx: number) => {
        const textY = y + 4.5 + (lineIdx * 4);
        const align = col.align || 'left';
        if (align === 'center') {
          doc.text(line, currentX + (col.width / 2), textY, { align: 'center' });
        } else if (align === 'right') {
          doc.text(line, currentX + col.width - 2, textY, { align: 'right' });
        } else {
          doc.text(line, currentX + 2, textY);
        }
      });
      
      if (idx < row.length - 1) {
        doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
        doc.line(currentX + col.width, y, currentX + col.width, y + rowHeight);
      }
      currentX += col.width;
    });
    
    y += rowHeight;
  };

  // Initial Draw
  drawHeader();

  // ==========================================
  // SECTION 1: Candidate Profile
  // ==========================================
  drawSectionHeader('1', 'Candidate Profile');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
  doc.text('A primary registry of the candidate\'s verified identification, contact parameters, and background milestones.', margin, y);
  y += 4;

  const profileData = [
    { label: 'Full Name', value: resolvedFullName },
    { label: 'Candidate ID', value: resolvedCandidateId },
    { label: 'Email Address', value: resolvedEmail },
    { label: 'Phone Number', value: resolvedPhone },
    { label: 'Current Location', value: resolvedLocation },
    { label: 'Job / Target Role', value: resolvedJobRole },
    { label: 'GitHub Link', value: resolvedGitHub },
    { label: 'LinkedIn Profile', value: resolvedLinkedIn },
    { label: 'Resume Upload', value: resolvedResumeUploadDate },
    { label: 'Assessment Date', value: resolvedAssessmentDate }
  ];

  checkPage(40);
  const colW = contentWidth / 2;
  const rowH = 6;
  doc.setFontSize(7.5);

  for (let i = 0; i < profileData.length; i += 2) {
    checkPage(rowH + 2);
    
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, contentWidth, rowH, 'F');
    doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
    doc.setLineWidth(0.15);
    doc.line(margin, y, margin + contentWidth, y);
    doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

    // Left Column
    const item1 = profileData[i];
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
    doc.text(item1.label + ':', margin + 3, y + 4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
    const val1 = item1.value || 'Not Provided';
    const splitVal1 = doc.splitTextToSize(val1, colW - 35);
    doc.text(splitVal1[0], margin + 30, y + 4);

    // Right Column
    if (i + 1 < profileData.length) {
      const item2 = profileData[i + 1];
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
      doc.text(item2.label + ':', margin + colW + 3, y + 4);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
      const val2 = item2.value || 'Not Provided';
      const splitVal2 = doc.splitTextToSize(val2, colW - 35);
      doc.text(splitVal2[0], margin + colW + 30, y + 4);
    }

    y += rowH;
  }
  y += 6;


  // ==========================================
  // SECTION 2: Resume Summary
  // ==========================================
  drawSectionHeader('2', 'Resume Summary');
  const summaryText = `The candidate, ${resolvedFullName}, possesses a target career focus as a ${resolvedJobRole}. ` +
    `Their background showcases approximately ${resolvedExperience} of experience and a formal education in ${resolvedEducation}. ` +
    `This report provides a multi-dimensional analysis connecting stated resume claims, proctored code performance, and public repository footprints. ` +
    `This summary acts as an initial diagnostic audit of core credentials, certifying technical alignment and authentic experience parameters prior to active human interviews.`;

  const splitSummary = doc.splitTextToSize(summaryText, contentWidth - 10);
  const cardHeight = (splitSummary.length * 4) + 8;
  
  checkPage(cardHeight + 4);
  doc.setFillColor(252, 253, 255);
  doc.setDrawColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
  doc.setLineWidth(0.2);
  doc.rect(margin, y, contentWidth, cardHeight, 'S');

  // Left accent line
  doc.setFillColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
  doc.rect(margin, y, 1.5, cardHeight, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
  doc.text(splitSummary, margin + 5, y + 5.5);
  y += cardHeight + 6;


  // ==========================================
  // SECTION 3: Resume Match
  // ==========================================
  drawSectionHeader('3', 'Resume Match');
  const breakdown = selectedAnalysis?.matchBreakdown || { technicalSkills: 80, experienceRelevance: 75, culturalAlignment: 85 };

  checkPage(24);
  // Main Score Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
  doc.rect(margin, y, 50, 18, 'FD');
  doc.setFillColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
  doc.rect(margin, y, 50, 1, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
  doc.text(`${resMatch}%`, margin + 25, y + 10, { align: 'center' });
  
  doc.setFontSize(6.5);
  doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
  doc.text('RESUME MATCH RATING', margin + 25, y + 14, { align: 'center' });

  // Score Explanation Box
  const matchExplanation = `This score evaluates the semantic overlap between the candidate's career documents and the job requirements. ` +
    `It weighs technical keyword presence (40%), professional role duration (40%), and education/project alignment (20%). A score above 80% represents highly aligned qualifications.\n` +
    `Detailed breakdown ratings: Technical Alignment: ${breakdown.technicalSkills}% | Experience Relevance: ${breakdown.experienceRelevance}% | Role Compatibility: ${breakdown.culturalAlignment}%.`;

  const splitExplanation = doc.splitTextToSize(matchExplanation, contentWidth - 58);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
  doc.text(splitExplanation, margin + 55, y + 5);

  y += 22;


  // ==========================================
  // SECTION 4: Timeline Analysis
  // ==========================================
  drawSectionHeader('4', 'Timeline Analysis');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
  doc.text('An audit of professional employment continuity, chronologies, and potential career gaps.', margin, y);
  y += 4;

  const careerTimeline = buildTimeline(parsed);
  if (careerTimeline && careerTimeline.events && careerTimeline.events.length > 0) {
    careerTimeline.events.slice(0, 4).forEach((ev) => {
      checkPage(10);
      doc.setDrawColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
      doc.setLineWidth(0.2);
      doc.line(margin + 2, y, margin + 2, y + 7);
      doc.setFillColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
      doc.circle(margin + 2, y + 1.5, 0.6, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
      doc.text(ev.title, margin + 6, y + 2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
      doc.text(`${ev.displayDate}  |  ${ev.subtitle}`, margin + 6, y + 5);
      y += 7;
    });
    y += 2;
  }

  // Gaps Analysis
  checkPage(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
  doc.text('Employment Gaps & Timeline Anomalies Analysis:', margin, y);
  y += 3.5;

  if (careerTimeline.gaps && careerTimeline.gaps.length > 0) {
    careerTimeline.gaps.forEach((gap) => {
      checkPage(12);
      doc.setFillColor(254, 242, 242);
      doc.setDrawColor(roseRGB[0], roseRGB[1], roseRGB[2]);
      doc.rect(margin, y, contentWidth, 9, 'FD');
      doc.setFillColor(roseRGB[0], roseRGB[1], roseRGB[2]);
      doc.rect(margin, y, 1, 9, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(153, 27, 27);
      doc.text(`Gap: ${gap.durationText} (${gap.positionText})`, margin + 3, y + 3.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
      doc.text(`Explanation: ${gap.explanation || 'No reason recorded. VeriHire recommends checking during verbal interview.'}`, margin + 3, y + 6.5);
      y += 11;
    });
  } else {
    checkPage(8);
    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(emeraldRGB[0], emeraldRGB[1], emeraldRGB[2]);
    doc.rect(margin, y, contentWidth, 7, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(6, 95, 70);
    doc.text('No significant Career Continuity gaps or timeline anomalies identified.', margin + 3, y + 4.5);
    y += 9;
  }
  y += 2;


  // ==========================================
  // SECTION 5: Resume Claims Verification
  // ==========================================
  drawSectionHeader('5', 'Resume Claims Verification');
  
  checkPage(15);
  // Summary Badges
  const badgeWidth = (contentWidth - 6) / 3;
  
  const drawSummaryBadge = (bx: number, val: string, titleStr: string, cRGB: number[]) => {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
    doc.rect(bx, y, badgeWidth, 10, 'FD');
    doc.setFillColor(cRGB[0], cRGB[1], cRGB[2]);
    doc.rect(bx, y, badgeWidth, 1, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(cRGB[0], cRGB[1], cRGB[2]);
    doc.text(val, bx + (badgeWidth / 2), y + 5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
    doc.text(titleStr, bx + (badgeWidth / 2), y + 8.5, { align: 'center' });
  };

  drawSummaryBadge(margin, `${totalClaims}`, 'TOTAL EXTRACTED CLAIMS', primaryRGB);
  drawSummaryBadge(margin + badgeWidth + 3, `${verifiedClaims}`, 'VERIFIED CLAIMS', emeraldRGB);
  drawSummaryBadge(margin + (badgeWidth * 2) + 6, `${needsReviewCount}`, 'REVIEW REQUIRED / FLAGS', roseRGB);
  y += 13;

  // Claims Table
  const claimsColWidths = [45, 30, 25, 20, 50];
  drawTableRow([
    { text: 'Extracted Claim Description', width: claimsColWidths[0], align: 'center' },
    { text: 'Claim Category', width: claimsColWidths[1], align: 'center' },
    { text: 'Verification Status', width: claimsColWidths[2], align: 'center' },
    { text: 'Confidence %', width: claimsColWidths[3], align: 'center' },
    { text: 'Auditor & Verification Remarks', width: claimsColWidths[4], align: 'center' }
  ], true);

  if (claims && claims.length > 0) {
    claims.slice(0, 7).forEach((claim) => {
      let statusColor = textLightRGB;
      if (claim.status === 'VERIFIED') statusColor = emeraldRGB;
      else if (claim.status === 'REJECTED' || claim.status === 'INCONSISTENCY DETECTED') statusColor = roseRGB;
      else statusColor = amberRGB;

      drawTableRow([
        { text: claim.claim, width: claimsColWidths[0], bold: true },
        { text: claim.category.replace('_', ' '), width: claimsColWidths[1] },
        { text: claim.status, width: claimsColWidths[2], align: 'center', textColor: statusColor, bold: true },
        { text: `${claim.confidence}%`, width: claimsColWidths[3], align: 'center', bold: true },
        { text: claim.reason || 'No discrepancies found.', width: claimsColWidths[4] }
      ]);
    });
  } else {
    drawTableRow([
      { text: 'No detailed claim verifications available.', width: contentWidth, align: 'center' }
    ]);
  }
  y += 6;


  // ==========================================
  // SECTION 6: Technical Assessment
  // ==========================================
  drawSectionHeader('6', 'Technical Assessment');
  
  checkPage(15);
  const techBadgeW = (contentWidth - 9) / 4;
  
  const drawTechBadge = (tx: number, val: string, titleStr: string, cRGB: number[]) => {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
    doc.rect(tx, y, techBadgeW, 11, 'FD');
    doc.setFillColor(cRGB[0], cRGB[1], cRGB[2]);
    doc.rect(tx, y, techBadgeW, 1, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(cRGB[0], cRGB[1], cRGB[2]);
    doc.text(val, tx + (techBadgeW / 2), y + 5.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
    doc.text(titleStr, tx + (techBadgeW / 2), y + 9, { align: 'center' });
  };

  drawTechBadge(margin, `${result.overallScore}%`, 'OVERALL SCORE', primaryRGB);
  drawTechBadge(margin + techBadgeW + 3, `${result.mcqScore ?? 0}%`, 'MCQ SCORE', emeraldRGB);
  drawTechBadge(margin + (techBadgeW * 2) + 6, `${result.codingScore ?? 0}%`, 'SANDBOX CODING', amberRGB);
  drawTechBadge(margin + (techBadgeW * 3) + 9, `${result.integrityScore ?? 100}%`, 'INTEGRITY INDEX', emeraldRGB);
  y += 14;

  // Explanation of scores
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
  doc.text('Overall Score represents a weighted composite of MCQ (30%), Sandbox Coding (40%), and Scenario Architecture (30%). Integrity Index represents proctor reliability, decreasing on focus violations.', margin, y);
  y += 5;

  // Strengths and Gaps Side-by-Side Cards
  const textS = strengthsList.map(s => `• ${s}`).join('\n');
  const textG = weaknessesList.map(w => `• ${w}`).join('\n');
  const cardW = (contentWidth - 4) / 2;

  const splitStrengths = doc.splitTextToSize(textS, cardW - 6);
  const splitGaps = doc.splitTextToSize(textG, cardW - 6);
  const sideCardH = Math.max(splitStrengths.length * 3.5, splitGaps.length * 3.5) + 10;

  checkPage(sideCardH + 4);
  
  // Strengths Card
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(16, 185, 129);
  doc.rect(margin, y, cardW, sideCardH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(6, 95, 70);
  doc.text('Identified Strengths:', margin + 3, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
  doc.text(splitStrengths, margin + 3, y + 9);

  // Gaps Card
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(239, 68, 68);
  doc.rect(margin + cardW + 4, y, cardW, sideCardH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(153, 27, 27);
  doc.text('Performance Gaps:', margin + cardW + 7, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
  doc.text(splitGaps, margin + cardW + 7, y + 9);

  y += sideCardH + 6;


  // ==========================================
  // SECTION 7: Skill-wise Performance
  // ==========================================
  drawSectionHeader('7', 'Skill-wise Performance');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
  doc.text('Competency levels scored from the technical assessment. Expert (>=85%): Senior master capability. Proficient (50-84%): Autonomous capability. Novice (<50%): Needs active supervision.', margin, y);
  y += 5;

  if (result.skillScores && result.skillScores.length > 0) {
    result.skillScores.forEach((sk) => {
      checkPage(12);
      
      let tier = 'Novice';
      if (sk.score >= 85) tier = 'Expert';
      else if (sk.score >= 50) tier = 'Proficient';

      const skillColorRGB = sk.score >= 85 ? emeraldRGB : sk.score >= 50 ? amberRGB : roseRGB;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
      doc.text(sk.skill, margin, y + 3);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
      doc.text(`Tier: ${tier}`, margin + 50, y + 3);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(skillColorRGB[0], skillColorRGB[1], skillColorRGB[2]);
      doc.text(`${sk.score}%`, margin + contentWidth - 12, y + 3);

      // Draw progress bar track
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y + 4.5, contentWidth, 1.5, 'F');
      doc.setFillColor(skillColorRGB[0], skillColorRGB[1], skillColorRGB[2]);
      doc.rect(margin, y + 4.5, (sk.score / 100) * contentWidth, 1.5, 'F');

      y += 8;
    });
  } else {
    checkPage(8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.text('No skill-specific score telemetry available.', margin + 2, y + 3);
    y += 8;
  }
  y += 4;


  // ==========================================
  // SECTION 8: GitHub Verification
  // ==========================================
  drawSectionHeader('8', 'GitHub Verification');
  
  if (githubAnalysis) {
    checkPage(24);
    // Info Container
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
    doc.rect(margin, y, contentWidth, 18, 'FD');
    doc.setFillColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
    doc.rect(margin, y, 1, 18, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
    doc.text(`Open-Source Profile: @${githubAnalysis.username}`, margin + 4, y + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
    doc.text(`Repository Count: ${githubAnalysis.repositoryCount}  |  Verification Status: ${githubAnalysis.verificationStatus}`, margin + 4, y + 8);
    doc.text(`Primary Languages: ${githubAnalysis.languages.slice(0, 4).join(', ')}`, margin + 4, y + 12);
    doc.text(`Frameworks Scanned: ${[...(githubAnalysis.frameworks || []), ...(githubAnalysis.apiTechnologies || [])].slice(0, 4).join(', ') || 'None'}`, margin + 4, y + 15.5);

    // Score Column
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
    doc.text(`${githubAnalysis.matchScore}%`, margin + contentWidth - 25, y + 8, { align: 'center' });
    doc.setFontSize(5.5);
    doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
    doc.text('OPEN-SOURCE FIT', margin + contentWidth - 25, y + 12, { align: 'center' });

    y += 22;

    // Repos list
    if (githubAnalysis.repositories && githubAnalysis.repositories.length > 0) {
      checkPage(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
      doc.text('Audited Repositories:', margin, y);
      y += 3.5;

      githubAnalysis.repositories.slice(0, 2).forEach((repo) => {
        checkPage(10);
        doc.setFillColor(252, 253, 255);
        doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
        doc.rect(margin, y, contentWidth, 8, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
        doc.text(repo.name, margin + 3, y + 3);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
        doc.text(repo.description || 'No description provided.', margin + 3, y + 6);
        y += 9;
      });
    }
  } else {
    checkPage(10);
    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
    doc.rect(margin, y, contentWidth, 7, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
    doc.text('No public open-source GitHub profile was connected or verified during intake.', margin + 3, y + 4.5);
    y += 9;
  }
  y += 4;


  // ==========================================
  // SECTION 9: Hiring Recommendation
  // ==========================================
  drawSectionHeader('9', 'Hiring Recommendation');
  
  checkPage(15);
  let statusRGB = primaryRGB;
  if (hiringRecommendation.includes('Highly')) statusRGB = emeraldRGB;
  else if (hiringRecommendation.includes('Do Not')) statusRGB = roseRGB;
  else if (hiringRecommendation.includes('Manual')) statusRGB = amberRGB;

  doc.setFillColor(statusRGB[0], statusRGB[1], statusRGB[2], 0.1);
  doc.setFillColor(250, 252, 255);
  doc.setDrawColor(statusRGB[0], statusRGB[1], statusRGB[2]);
  doc.rect(margin, y, contentWidth, 9, 'FD');
  doc.setFillColor(statusRGB[0], statusRGB[1], statusRGB[2]);
  doc.rect(margin, y, 1.2, 9, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(statusRGB[0], statusRGB[1], statusRGB[2]);
  doc.text(`DECISION PREDICTION: ${hiringRecommendation.toUpperCase()}`, margin + 3, y + 5.5);
  y += 11;

  const splitRecRationale = doc.splitTextToSize(`Dynamic System Rationale: ${recDescription}`, contentWidth - 4);
  checkPage(splitRecRationale.length * 3.5 + 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
  doc.text(splitRecRationale, margin, y);
  y += splitRecRationale.length * 3.5 + 6;


  // ==========================================
  // SECTION 10: Recruiter Notes
  // ==========================================
  drawSectionHeader('10', 'Recruiter Notes');
  const recruiterNotesText = result.recruiterComments || 'No screening notes or evaluation remarks have been finalized by the recruiting lead yet.';
  
  const splitRecNotes = doc.splitTextToSize(recruiterNotesText, contentWidth - 10);
  const notesBoxH = (splitRecNotes.length * 3.5) + 8;
  
  checkPage(notesBoxH + 4);
  doc.setFillColor(255, 255, 240); // Soft yellow notepad background
  doc.setDrawColor(230, 230, 180);
  doc.rect(margin, y, contentWidth, notesBoxH, 'FD');
  
  doc.setDrawColor(210, 180, 140);
  doc.line(margin + 2.5, y, margin + 2.5, y + notesBoxH);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 51, 51);
  doc.text(splitRecNotes, margin + 6, y + 5.5);
  y += notesBoxH + 6;


  // ==========================================
  // SECTION 11: Overall Hiring Score
  // ==========================================
  drawSectionHeader('11', 'Overall Hiring Score');
  
  checkPage(24);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
  doc.rect(margin, y, contentWidth, 18, 'FD');
  doc.setFillColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
  doc.rect(margin + contentWidth - 35, y, 0.5, 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(primaryRGB[0], primaryRGB[1], primaryRGB[2]);
  doc.text(`${overallHiringScore}%`, margin + contentWidth - 17, y + 10, { align: 'center' });
  doc.setFontSize(5.5);
  doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
  doc.text('OVERALL SCORE', margin + contentWidth - 17, y + 14, { align: 'center' });

  // Formula details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
  doc.text('Composite Hiring Algorithm Weights:', margin + 4, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(textDarkRGB[0], textDarkRGB[1], textDarkRGB[2]);
  doc.text(`- Resume Credibility Match Weight: ${githubAnalysis ? '30%' : '40%'}\n- Proctored Technical Assessment Score: ${githubAnalysis ? '50%' : '60%'}\n- Verified GitHub Digital Contribution Footprint: ${githubAnalysis ? '20%' : 'N/A (Unavailable)'}`, margin + 4, y + 9);

  y += 22;


  // ==========================================
  // SECTION 12: Final Recommendation
  // ==========================================
  drawSectionHeader('12', 'Final Recommendation');
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
  doc.text('Suggested technical focus areas and formal auditor signature validation.', margin, y);
  y += 4;

  const topicsList = result.suggestedLearningAreas && result.suggestedLearningAreas.length > 0 ? result.suggestedLearningAreas : ['Credential continuity validation', 'Technical architectural design deep dive'];
  checkPage(15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(secondaryRGB[0], secondaryRGB[1], secondaryRGB[2]);
  doc.text('Suggested Interview Focus & Validation Topics:', margin, y);
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  topicsList.forEach((t) => {
    checkPage(5);
    doc.text(`• ${t}`, margin + 3, y);
    y += 4;
  });
  y += 3;

  // Signatures
  checkPage(24);
  doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
  doc.setLineWidth(0.3);
  doc.line(margin, y + 12, margin + 50, y + 12);
  doc.line(margin + 60, y + 12, margin + 110, y + 12);
  doc.line(margin + 120, y + 12, margin + 170, y + 12);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
  doc.text('LEAD SCREENING AUDITOR', margin, y + 15.5);
  doc.text('DATE CERTIFIED', margin + 60, y + 15.5);
  doc.text('VERIHIRE DIGITAL TIMESTAMP', margin + 120, y + 15.5);

  doc.setFont('helvetica', 'normal');
  doc.text('System Certified', margin + 120, y + 10);
  doc.text(new Date().toLocaleDateString(), margin + 60, y + 10);
  y += 24;


  // ==========================================
  // Post-process Page Footers
  // ==========================================
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(borderRGB[0], borderRGB[1], borderRGB[2]);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(textLightRGB[0], textLightRGB[1], textLightRGB[2]);
    doc.text('VeriHire Candidate Evaluation Report | Confidential Recruiter Copy', margin, pageHeight - 8);
    doc.text('Generated Automatically', pageWidth / 2, pageHeight - 8, { align: 'center' });
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }

  const formattedNameForFile = resolvedFullName
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('_')
    .replace(/[^a-zA-Z0-9_]+/g, '');
  doc.save(`VeriHire_Assessment_Report_${formattedNameForFile}.pdf`);
}
