import { Injectable } from '@angular/core';
import { jsPDF } from 'jspdf';
import { Order, SalesReport } from '../models/backend-api.model';

export interface ReportExportOptions {
  periodType: 'WEEKLY' | 'MONTHLY';
  startDate: Date;
  endDate: Date;
  branchName?: string;
  report: SalesReport;
  orders: Order[];
}

@Injectable({
  providedIn: 'root',
})
export class ReportPdfService {
  /**
   * Generates and downloads a branded PDF sales analytics report for Top Wok.
   */
  public generateAndDownloadReport(options: ReportExportOptions): void {
    const { periodType, startDate, endDate, branchName, report, orders } = options;

    const isWeekly = periodType === 'WEEKLY';
    const periodLabel = isWeekly ? 'Weekly Sales Analytics Report' : 'Monthly Sales Analytics Report';
    const periodSub = isWeekly ? '7-Day Performance Overview' : '30-Day Performance Overview';

    const PDFClass: any = jsPDF || (window as any).jspdf?.jsPDF || (window as any).jsPDF;
    const doc: any = new PDFClass({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;
    const contentWidth = pageWidth - margin * 2;

    let y = 14;

    // --- 1. HEADER BANNER ---
    // Background card for header
    doc.setFillColor(24, 24, 27); // #18181b Dark Charcoal
    doc.roundedRect(margin, y, contentWidth, 32, 3, 3, 'F');

    // Accent line (Gold)
    doc.setFillColor(212, 175, 55); // #d4af37 Gold
    doc.rect(margin, y + 31, contentWidth, 1.2, 'F');

    // Top Wok Title
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('TOP WOK AUTHENTIC ASIAN CUISINE', margin + 6, y + 9);

    // Subtitle & Tagline
    doc.setTextColor(212, 175, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(periodLabel.toUpperCase(), margin + 6, y + 16);

    doc.setTextColor(161, 161, 170); // #a1a1aa Muted
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const dateRangeStr = `${this.formatDate(startDate)} to ${this.formatDate(endDate)}`;
    doc.text(`Reporting Period: ${dateRangeStr}  |  Branch: ${branchName || 'All Branches'}`, margin + 6, y + 22);

    const generatedDateStr = new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    doc.text(`Generated: ${generatedDateStr}  |  Status: Verified Executive Record`, margin + 6, y + 27);

    y += 38;

    // --- 2. EXECUTIVE SUMMARY METRICS (4 BOXES) ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text('1. Executive Performance Summary', margin, y);
    y += 5;

    const boxGap = 4;
    const boxWidth = (contentWidth - boxGap * 3) / 4;
    const boxHeight = 22;

    const metrics = [
      {
        title: 'Gross Revenue',
        value: this.formatCurrency(report.totalRevenue),
        sub: `${report.totalOrders} total orders`,
        borderColor: [212, 175, 55], // Gold
        bgColor: [254, 252, 240],
      },
      {
        title: 'Avg Order Value',
        value: this.formatCurrency(report.averageOrderValue),
        sub: 'Per completed order',
        borderColor: [61, 186, 126], // Green
        bgColor: [240, 253, 244],
      },
      {
        title: 'Completed Orders',
        value: `${report.completedOrders}`,
        sub: `${this.calcRate(report.completedOrders, report.totalOrders)}% completion rate`,
        borderColor: [77, 163, 255], // Blue
        bgColor: [239, 246, 255],
      },
      {
        title: 'Cancelled Orders',
        value: `${report.cancelledOrders}`,
        sub: `${this.calcRate(report.cancelledOrders, report.totalOrders)}% cancellation rate`,
        borderColor: [239, 68, 68], // Red
        bgColor: [254, 242, 242],
      },
    ];

    metrics.forEach((m, idx) => {
      const bx = margin + idx * (boxWidth + boxGap);
      // Box background
      doc.setFillColor(m.bgColor[0], m.bgColor[1], m.bgColor[2]);
      doc.setDrawColor(m.borderColor[0], m.borderColor[1], m.borderColor[2]);
      doc.setLineWidth(0.4);
      doc.roundedRect(bx, y, boxWidth, boxHeight, 2, 2, 'FD');

      // Top colored accent tag
      doc.setFillColor(m.borderColor[0], m.borderColor[1], m.borderColor[2]);
      doc.rect(bx + 1, y, boxWidth - 2, 1.2, 'F');

      // Title
      doc.setTextColor(113, 113, 122);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(m.title, bx + 3, y + 6);

      // Value
      doc.setTextColor(24, 24, 27);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(m.value, bx + 3, y + 13);

      // Sub
      doc.setTextColor(113, 113, 122);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text(m.sub, bx + 3, y + 18.5);
    });

    y += boxHeight + 7;

    // --- 3. FULFILLMENT BREAKDOWN & REVENUE DISTRIBUTION ---
    const halfWidth = (contentWidth - 6) / 2;

    // Left Box: Delivery vs Pickup Channels
    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, y, halfWidth, 25, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 24, 27);
    doc.text('Order Fulfillment Channels', margin + 4, y + 5.5);

    const deliveryOrders = report.orderTypeBreakdown?.DELIVERY || 0;
    const pickupOrders = report.orderTypeBreakdown?.PICKUP || 0;
    const delivRate = this.calcRate(deliveryOrders, report.totalOrders);
    const pickupRate = this.calcRate(pickupOrders, report.totalOrders);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`• Delivery Orders:  ${deliveryOrders} orders (${delivRate}%)`, margin + 4, y + 12);
    doc.text(`• Pickup / Takeaway: ${pickupOrders} orders (${pickupRate}%)`, margin + 4, y + 18);

    // Right Box: Operational Summary
    const rx = margin + halfWidth + 6;
    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(228, 228, 231);
    doc.roundedRect(rx, y, halfWidth, 25, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 24, 27);
    doc.text('Operational Scope & Volume', rx + 4, y + 5.5);

    const activeOrders = orders.filter((o) => o.status !== 'CANCELLED');
    const totalUnitsSold = (report.topSellingProducts || []).reduce((acc, p) => acc + (p.unitsSold || 0), 0);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`• Total Active Orders Placed:  ${activeOrders.length}`, rx + 4, y + 12);
    doc.text(`• Total Food Portions Sold:    ${totalUnitsSold} units`, rx + 4, y + 18);

    y += 31;

    // --- 4. SALES TREND BREAKDOWN (TABLE) ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    const tableHeaderTitle = isWeekly ? '2. 7-Day Daily Sales Breakdown' : '2. Periodic Sales Summary Breakdown';
    doc.text(tableHeaderTitle, margin, y);
    y += 5;

    // Daily breakdown rows computed from actual orders in the period
    const dayRows = this.buildDailyBreakdown(orders, isWeekly ? 7 : 30, endDate);

    // Table Header
    const colX = [margin, margin + 45, margin + 80, margin + 115, margin + 145];
    doc.setFillColor(24, 24, 27);
    doc.rect(margin, y, contentWidth, 7, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('Date / Day', colX[0] + 3, y + 4.8);
    doc.text('Orders Count', colX[1] + 3, y + 4.8);
    doc.text('Gross Sales', colX[2] + 3, y + 4.8);
    doc.text('Avg Order Value', colX[3] + 3, y + 4.8);
    doc.text('Share of Sales', colX[4] + 3, y + 4.8);
    y += 7;

    // Table Rows
    const totalRev = report.totalRevenue || 1;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    const rowsToDisplay = isWeekly ? dayRows : dayRows.slice(0, 10); // Show up to 10 rows on page 1

    rowsToDisplay.forEach((r, idx) => {
      const isAlt = idx % 2 === 1;
      if (isAlt) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 6, 'F');
      }
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y + 6, margin + contentWidth, y + 6);

      doc.setTextColor(30, 41, 59);
      doc.text(r.label, colX[0] + 3, y + 4.2);
      doc.text(`${r.orderCount}`, colX[1] + 3, y + 4.2);
      doc.text(this.formatCurrency(r.revenue), colX[2] + 3, y + 4.2);
      doc.text(this.formatCurrency(r.aov), colX[3] + 3, y + 4.2);

      const share = Math.round((r.revenue / totalRev) * 100);
      doc.text(`${share}%`, colX[4] + 3, y + 4.2);

      y += 6;
    });

    if (!isWeekly && dayRows.length > 10) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(`* Showing latest 10 days of active transactions in 30-day window. Full detailed logs available in CSV.`, margin + 3, y + 4);
      y += 6;
    }

    y += 6;

    // Check if we need a page break or have enough room for top selling products
    if (y + 50 > pageHeight) {
      this.drawFooter(doc, 1, 2);
      doc.addPage();
      y = 14;
      this.drawPageHeader(doc, periodLabel, dateRangeStr);
      y += 20;
    }

    // --- 5. TOP SELLING DISHES & PRODUCTS RANKING ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text('3. Top Selling Dishes & Revenue Contribution', margin, y);
    y += 5;

    const topList = (report.topSellingProducts || []).slice(0, 8);

    if (topList.length === 0) {
      doc.setFillColor(250, 250, 250);
      doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'F');
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('No dish sales recorded in this period yet.', margin + 6, y + 8);
      y += 18;
    } else {
      // Top dishes table
      const pCol = [margin, margin + 14, margin + 85, margin + 120, margin + 155];
      doc.setFillColor(212, 175, 55);
      doc.rect(margin, y, contentWidth, 6.5, 'F');

      doc.setTextColor(24, 24, 27);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Rank', pCol[0] + 3, y + 4.5);
      doc.text('Dish / Product Name', pCol[1] + 3, y + 4.5);
      doc.text('Units Sold', pCol[2] + 3, y + 4.5);
      doc.text('Gross Sales', pCol[3] + 3, y + 4.5);
      doc.text('% Revenue', pCol[4] + 3, y + 4.5);
      y += 6.5;

      topList.forEach((prod, idx) => {
        const isAlt = idx % 2 === 1;
        if (isAlt) {
          doc.setFillColor(254, 252, 240);
          doc.rect(margin, y, contentWidth, 5.8, 'F');
        }
        doc.setDrawColor(241, 245, 249);
        doc.line(margin, y + 5.8, margin + contentWidth, y + 5.8);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(212, 175, 55);
        doc.text(`#${idx + 1}`, pCol[0] + 3, y + 4);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(30, 41, 59);
        const truncatedName = prod.productName.length > 38 ? prod.productName.substring(0, 35) + '...' : prod.productName;
        doc.text(truncatedName, pCol[1] + 3, y + 4);

        doc.text(`${prod.unitsSold} portions`, pCol[2] + 3, y + 4);
        doc.text(this.formatCurrency(prod.totalRevenue), pCol[3] + 3, y + 4);

        const prodShare = Math.round((prod.totalRevenue / totalRev) * 100);
        doc.text(`${prodShare}%`, pCol[4] + 3, y + 4);

        y += 5.8;
      });
    }

    // --- FOOTER ON FINAL PAGE ---
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      this.drawFooter(doc, p, totalPages);
    }

    // Download PDF file
    const fileDate = this.formatIsoDate(endDate);
    const filename = `TopWok_${periodType.toLowerCase()}_sales_report_${fileDate}.pdf`;
    doc.save(filename);
  }

  private drawPageHeader(doc: any, title: string, dateRange: string): void {
    const margin = 14;
    const pageWidth = doc.internal.pageSize.getWidth();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(24, 24, 27);
    doc.text(`TOP WOK • ${title.toUpperCase()}`, margin, 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(113, 113, 122);
    doc.text(`Period: ${dateRange}`, pageWidth - margin - 50, 10);
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, 12, pageWidth - margin, 12);
  }

  private drawFooter(doc: any, pageNum: number, totalPages: number): void {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(161, 161, 170);
    doc.text('Top Wok Asian Cuisine Management System • Strictly Confidential Sales Data', margin, pageHeight - 7);
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin - 18, pageHeight - 7);
  }

  private buildDailyBreakdown(orders: Order[], days: number, anchorDate: Date): Array<{ label: string; orderCount: number; revenue: number; aov: number }> {
    const list: Array<{ label: string; orderCount: number; revenue: number; aov: number }> = [];
    const validOrders = orders.filter((o) => o.status !== 'CANCELLED');

    for (let i = days - 1; i >= 0; i--) {
      const target = new Date(anchorDate);
      target.setDate(target.getDate() - i);
      target.setHours(0, 0, 0, 0);

      const nextDay = new Date(target);
      nextDay.setDate(nextDay.getDate() + 1);

      const dayOrders = validOrders.filter((o) => {
        const d = new Date(o.createdAt || o.updatedAt || Date.now());
        return d >= target && d < nextDay;
      });

      const dayRevenue = dayOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
      const aov = dayOrders.length > 0 ? dayRevenue / dayOrders.length : 0;

      const dateLabel = target.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
      });

      list.push({
        label: dateLabel,
        orderCount: dayOrders.length,
        revenue: Math.round(dayRevenue * 100) / 100,
        aov: Math.round(aov * 100) / 100,
      });
    }

    return list;
  }

  private formatCurrency(amount: number): string {
    const num = Number(amount || 0);
    return `£${num.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  private formatDate(d: Date): string {
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  private formatIsoDate(d: Date): string {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private calcRate(part: number, total: number): number {
    if (!total) return 0;
    return Math.round(((part || 0) / total) * 100);
  }
}
