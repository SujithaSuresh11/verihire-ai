export interface TimelineEvent {
  id: string;
  type: 'education' | 'experience' | 'internship';
  title: string;
  subtitle: string;
  startDate: Date;
  endDate: Date;
  displayDate: string;
  isCurrent: boolean;
}

export interface CareerGap {
  id: string;
  startDate: Date;
  endDate: Date;
  durationMonths: number;
  durationText: string;
  positionText: string; // e.g., "Between B.Tech and Senior Engineer"
  explanation?: string;
}

const monthMap: { [key: string]: number } = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  january: 0, february: 1, march: 2, april: 3, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
};

export function parseDateString(s: string, isEnd: boolean = false): { date: Date; isCurrent: boolean } | null {
  const clean = s.trim().toLowerCase();
  if (clean.includes('present') || clean.includes('current') || clean.includes('now') || clean.includes('till date')) {
    // Current time is July 2026 as per local time/env
    return { date: new Date(2026, 6, 15), isCurrent: true };
  }

  // Match Month Year e.g., "June 2021" or "Jun 2021"
  const monthYearRegex = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})\b/i;
  const myMatch = clean.match(monthYearRegex);
  if (myMatch) {
    const monthStr = myMatch[1].substring(0, 3);
    const month = monthMap[monthStr] !== undefined ? monthMap[monthStr] : 0;
    const year = parseInt(myMatch[2], 10);
    return { date: new Date(year, month, 1), isCurrent: false };
  }

  // Match MM/YYYY e.g., "06/2021" or "6/2021"
  const slashRegex = /\b(\d{1,2})\/(\d{4})\b/;
  const sMatch = clean.match(slashRegex);
  if (sMatch) {
    const month = Math.max(0, Math.min(11, parseInt(sMatch[1], 10) - 1));
    const year = parseInt(sMatch[2], 10);
    return { date: new Date(year, month, 1), isCurrent: false };
  }

  // Match simple year e.g., "2021"
  const yearRegex = /\b((?:19|20)\d{2})\b/;
  const yMatch = clean.match(yearRegex);
  if (yMatch) {
    const year = parseInt(yMatch[1], 10);
    const month = isEnd ? 11 : 0; // December for end of year, January for start of year
    return { date: new Date(year, month, 1), isCurrent: false };
  }

  return null;
}

export function buildTimeline(parsedInfo: any): { events: TimelineEvent[]; gaps: CareerGap[] } {
  if (!parsedInfo) {
    return { events: [], gaps: [] };
  }

  const events: TimelineEvent[] = [];

  // 1. Process Education
  if (parsedInfo.education && Array.isArray(parsedInfo.education)) {
    parsedInfo.education.forEach((edu: any, index: number) => {
      if (!edu.collegeName || edu.collegeName === 'Not Available') return;
      
      const gradYearStr = edu.graduationYear || '';
      let startDate = new Date(2019, 8, 1); // Defaults
      let endDate = new Date(2023, 5, 1);
      let isCurrent = false;

      const dateParts = gradYearStr.split(/(?:\-|–|—|to|until)/i);
      if (dateParts.length >= 2) {
        const startInfo = parseDateString(dateParts[0], false);
        const endInfo = parseDateString(dateParts[1], true);
        if (startInfo) startDate = startInfo.date;
        if (endInfo) {
          endDate = endInfo.date;
          isCurrent = endInfo.isCurrent;
        }
      } else if (dateParts.length === 1 && dateParts[0].trim()) {
        const endInfo = parseDateString(dateParts[0], true);
        if (endInfo) {
          endDate = endInfo.date;
          isCurrent = endInfo.isCurrent;
          // Assume standard 4-year degree prior to graduation
          startDate = new Date(endDate.getFullYear() - 4, 8, 1);
        }
      }

      events.push({
        id: `edu-${index}`,
        type: 'education',
        title: edu.degree && edu.degree !== 'Not Available' ? edu.degree : 'Degree',
        subtitle: edu.collegeName,
        startDate,
        endDate,
        displayDate: gradYearStr || `${startDate.getFullYear()}–${endDate.getFullYear()}`,
        isCurrent
      });
    });
  }

  // 2. Process Experience
  if (parsedInfo.experience && Array.isArray(parsedInfo.experience)) {
    parsedInfo.experience.forEach((exp: any, index: number) => {
      if (!exp.companyName || exp.companyName === 'Not Available') return;

      const durationStr = exp.duration || '';
      let startDate = new Date(2022, 0, 1); // Defaults
      let endDate = new Date(2023, 11, 1);
      let isCurrent = false;

      const dateParts = durationStr.split(/(?:\-|–|—|to|until)/i);
      if (dateParts.length >= 2) {
        const startInfo = parseDateString(dateParts[0], false);
        const endInfo = parseDateString(dateParts[1], true);
        if (startInfo) startDate = startInfo.date;
        if (endInfo) {
          endDate = endInfo.date;
          isCurrent = endInfo.isCurrent;
        }
      } else if (dateParts.length === 1 && dateParts[0].trim()) {
        const startInfo = parseDateString(dateParts[0], false);
        if (startInfo) {
          startDate = startInfo.date;
          endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 6, 1); // fallback 6 months
        }
      }

      events.push({
        id: `exp-${index}`,
        type: 'experience',
        title: exp.jobRole && exp.jobRole !== 'Not Available' ? exp.jobRole : 'Software Engineer',
        subtitle: exp.companyName,
        startDate,
        endDate,
        displayDate: durationStr || `${startDate.getFullYear()}–${endDate.getFullYear()}`,
        isCurrent
      });
    });
  }

  // 3. Process Internships (from the string list)
  if (parsedInfo.internships && Array.isArray(parsedInfo.internships)) {
    parsedInfo.internships.forEach((intern: string, index: number) => {
      if (!intern || intern === 'Not Available') return;

      // Extract details if format is e.g. "Software Intern at Google (June 2022 - Aug 2022)"
      let title = 'Internship';
      let subtitle = 'Unspecified Organization';
      let displayDate = 'Dates not specified';
      let startDate = new Date(2021, 5, 1);
      let endDate = new Date(2021, 7, 1);
      let isCurrent = false;

      // Extract paren date first
      const parenMatch = intern.match(/\(([^)]+)\)/);
      const dateStr = parenMatch ? parenMatch[1] : intern;

      const dateParts = dateStr.split(/(?:\-|–|—|to|until)/i);
      let foundDates = false;
      if (dateParts.length >= 2) {
        const startInfo = parseDateString(dateParts[0], false);
        const endInfo = parseDateString(dateParts[1], true);
        if (startInfo && endInfo) {
          startDate = startInfo.date;
          endDate = endInfo.date;
          isCurrent = endInfo.isCurrent;
          displayDate = dateParts.map(p => p.trim()).join('–');
          foundDates = true;
        }
      }

      // Title & Subtitle Parsing
      const cleanIntern = intern.replace(/\([^)]+\)/, '').trim();
      const splitAt = cleanIntern.split(/\s+at\s+|\s+@\s+/i);
      if (splitAt.length >= 2) {
        title = splitAt[0].trim();
        subtitle = splitAt[1].trim();
      } else {
        title = cleanIntern;
      }

      // Only add internship if we found valid dates, or if we didn't but want to represent it
      events.push({
        id: `intern-${index}`,
        type: 'internship',
        title,
        subtitle,
        startDate,
        endDate,
        displayDate: foundDates ? displayDate : 'Summer Period',
        isCurrent
      });
    });
  }

  // Sort events chronologically by startDate
  events.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

  // 4. Gap Detection Logic (Sweep Line Interval Union)
  const gaps: CareerGap[] = [];
  if (events.length > 1) {
    let maxEndDate = events[0].endDate;
    let lastEvent = events[0];

    for (let i = 1; i < events.length; i++) {
      const currentEvent = events[i];
      
      // If current start is after the max end date seen so far, check for a gap
      if (currentEvent.startDate.getTime() > maxEndDate.getTime()) {
        const diffMs = currentEvent.startDate.getTime() - maxEndDate.getTime();
        const diffMonths = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 30.4375));

        // Detect any gaps longer than 6 months (excluding normal semester breaks / short transitions)
        if (diffMonths >= 6) {
          const years = Math.floor(diffMonths / 12);
          const remainingMonths = diffMonths % 12;
          let durationText = '';
          if (years > 0) {
            durationText += `${years} Year${years > 1 ? 's' : ''}`;
            if (remainingMonths > 0) {
              durationText += ` ${remainingMonths} Month${remainingMonths > 1 ? 's' : ''}`;
            }
          } else {
            durationText += `${diffMonths} Months`;
          }

          const posText = `Between ${lastEvent.title} (${lastEvent.subtitle}) and ${currentEvent.title} (${currentEvent.subtitle})`;
          
          // Generate realistic candidate explanation from raw text if available, or a clean professional placeholder
          let explanation = 'Seeking new opportunities, pursuing independent learning, or working on personal coding projects.';
          
          // Simple rule: if we can locate some text in rawText, or we fallback
          if (parsedInfo.rawText) {
            const lowerRaw = parsedInfo.rawText.toLowerCase();
            if (lowerRaw.includes('freelance') || lowerRaw.includes('self-employed')) {
              explanation = 'Freelance work and contract software engineering projects during transition.';
            } else if (lowerRaw.includes('sabbatical') || lowerRaw.includes('travel')) {
              explanation = 'Planned career sabbatical for personal growth and technical research.';
            } else if (lowerRaw.includes('upskilling') || lowerRaw.includes('bootcamp') || lowerRaw.includes('course')) {
              explanation = 'Dedicated time for full-time upskilling, certifications, and technical specialization courses.';
            }
          }

          gaps.push({
            id: `gap-${i}`,
            startDate: new Date(maxEndDate),
            endDate: new Date(currentEvent.startDate),
            durationMonths: diffMonths,
            durationText,
            positionText: posText,
            explanation
          });
        }
      }

      if (currentEvent.endDate.getTime() > maxEndDate.getTime()) {
        maxEndDate = currentEvent.endDate;
        lastEvent = currentEvent;
      }
    }
  }

  return { events, gaps };
}
