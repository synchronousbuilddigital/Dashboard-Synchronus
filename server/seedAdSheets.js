export const initialSeemeeFunnel = [
  { id: 'fn-1', stage: '1. Product Discovery', eventName: 'view_item', eventCount: 280, convRateViews: 1.0, stepRate: 1.0 },
  { id: 'fn-2', stage: '2. Intent to Purchase', eventName: 'Purchse_Process_start', eventCount: 263, convRateViews: 0.9393, stepRate: 0.9393 },
  { id: 'fn-3', stage: '3. Add to Cart', eventName: 'add_to_cart', eventCount: 9, convRateViews: 0.0321, stepRate: 0.0342 },
  { id: 'fn-4', stage: '4. Checkout Initiated', eventName: 'begin_checkout', eventCount: 5, convRateViews: 0.0179, stepRate: 0.5556 },
  { id: 'fn-5', stage: '5. Purchase Completed', eventName: 'purchase', eventCount: 1, convRateViews: 0.0036, stepRate: 0.2 }
];

function buildDailyRow(id, campaignName, date, day, spend, impressions, reach, clicks, conversions = 0, avgCpcOverride = null, costPerConvOverride = null, peakHours = '', logins = 0, downloads = 0) {
  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
  const convRate = clicks > 0 && conversions > 0 ? Number(((conversions / clicks) * 100).toFixed(2)) : 0;
  const costPerConv = costPerConvOverride !== null ? costPerConvOverride : (conversions > 0 ? Number((spend / conversions).toFixed(2)) : 0);
  const avgCpc = avgCpcOverride !== null ? avgCpcOverride : (clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0);
  return {
    id,
    campaignName,
    date,
    day,
    spend,
    impressions,
    reach,
    clicks,
    ctr,
    conversions,
    convRate,
    costPerConv,
    avgCpc,
    peakHours,
    logins,
    downloads
  };
}

export const initialDailyTrackers = [
  // =========================================================================
  // SHEET 3: Google - App promotion- BWORTH App-3 (Oct 5 – Nov 29, 2026)
  // =========================================================================
  buildDailyRow('dl-g3-1', 'App promotion- BWORTH App-3', '2026-10-05', 'Monday', 257.51, 2892, 2892, 172, 46, 1.50, 5.60, '3pm-4pm, 6pm-12am', 4, 79),
  buildDailyRow('dl-g3-2', 'App promotion- BWORTH App-3', '2026-10-06', 'Tuesday', 311.21, 2451, 2451, 159, 60, 1.96, 5.19, '5am-7pm, 9pm-12am', 28, 93),
  buildDailyRow('dl-g3-3', 'App promotion- BWORTH App-3', '2026-10-07', 'Wednesday', 987.32, 8063, 8063, 584, 169, 1.69, 5.84, '1am-11am, 11am-12am (Uttar Pradesh)', 26, 215),
  buildDailyRow('dl-g3-4', 'App promotion- BWORTH App-3', '2026-10-08', 'Thursday', 143.75, 1223, 1223, 79, 38, 1.82, 3.93, '1am-4am, 7am-12pm (Rajasthan)', 15, 16),
  buildDailyRow('dl-g3-5', 'App promotion- BWORTH App-3', '2026-10-09', 'Friday', 860.00, 6596, 6596, 563, 153, 1.53, 5.62, '5pm-12am (Delhi)', 12, 171),
  buildDailyRow('dl-g3-6', 'App promotion- BWORTH App-3', '2026-10-10', 'Saturday', 331.71, 2396, 2396, 246, 79, 1.35, 4.20, '7pm-12am (Punjab)', 16, 126),
  buildDailyRow('dl-g3-7', 'App promotion- BWORTH App-3', '2026-10-11', 'Sunday', 547.62, 3093, 3093, 379, 108, 1.44, 5.07, '8am-11am (Madhya Pradesh)', 31, 107),
  buildDailyRow('dl-g3-8', 'App promotion- BWORTH App-3', '2026-10-12', 'Monday', 876.10, 6118, 6118, 684, 165, 1.28, 5.31, '2pm-12am (Haryana)', 30, 262),
  buildDailyRow('dl-g3-9', 'App promotion- BWORTH App-3', '2026-10-13', 'Tuesday', 932.18, 6853, 6853, 797, 163, 1.17, 5.72, '5am-5pm', 29, 151),
  buildDailyRow('dl-g3-10', 'App promotion- BWORTH App-3', '2026-10-14', 'Wednesday', 500.38, 3289, 3289, 411, 84, 1.22, 5.96, '1am-12am', 28, 130),
  buildDailyRow('dl-g3-11', 'App promotion- BWORTH App-3', '2026-10-15', 'Thursday', 505.14, 2898, 2898, 417, 104, 1.21, 4.86, '7am-6pm', 33, 139),
  buildDailyRow('dl-g3-12', 'App promotion- BWORTH App-3', '2026-10-16', 'Friday', 616.51, 4328, 4328, 518, 121, 1.19, 5.10, '8am-11pm', 36, 183),
  buildDailyRow('dl-g3-13', 'App promotion- BWORTH App-3', '2026-10-17', 'Saturday', 580.57, 4136, 4136, 525, 121, 1.11, 4.80, '2am-10pm', 49, 157),
  buildDailyRow('dl-g3-14', 'App promotion- BWORTH App-3', '2026-10-18', 'Sunday', 575.88, 4012, 4012, 528, 142, 1.09, 4.06, '1am-11pm', 65, 163),
  buildDailyRow('dl-g3-15', 'App promotion- BWORTH App-3', '2026-10-19', 'Monday', 559.90, 5295, 5295, 619, 128, 0.90, 4.37, '1am-11pm', 55, 163),
  buildDailyRow('dl-g3-16', 'App promotion- BWORTH App-3', '2026-10-20', 'Tuesday', 519.69, 4219, 4219, 488, 130, 1.06, 4.00, '1am-11pm', 64, 161),
  buildDailyRow('dl-g3-17', 'App promotion- BWORTH App-3', '2026-10-21', 'Wednesday', 523.28, 5262, 5262, 573, 140, 0.91, 3.74, '7pm-10pm', 67, 209),
  buildDailyRow('dl-g3-18', 'App promotion- BWORTH App-3', '2026-10-22', 'Thursday', 506.35, 4259, 4259, 615, 158, 0.82, 3.20, '1am-10pm', 71, 172),
  buildDailyRow('dl-g3-19', 'App promotion- BWORTH App-3', '2026-10-23', 'Friday', 482.65, 3821, 3821, 541, 128, 0.89, 3.77, '4am-10pm', 84, 188),
  buildDailyRow('dl-g3-20', 'App promotion- BWORTH App-3', '2026-10-24', 'Saturday', 487.96, 3270, 3270, 501, 150, 0.97, 3.25, '6am-10pm', 111, 231),
  buildDailyRow('dl-g3-21', 'App promotion- BWORTH App-3', '2026-10-25', 'Sunday', 491.84, 4476, 4476, 568, 186, 0.87, 2.64, '5am-9pm', 144, 235),
  buildDailyRow('dl-g3-22', 'App promotion- BWORTH App-3', '2026-10-26', 'Monday', 485.55, 9581, 9581, 842, 222, 0.58, 2.19, '1am-10pm', 154, 265),
  buildDailyRow('dl-g3-23', 'App promotion- BWORTH App-3', '2026-10-27', 'Tuesday', 484.53, 8786, 8786, 816, 204, 0.59, 2.38, '1am-11pm', 138, 256),
  buildDailyRow('dl-g3-24', 'App promotion- BWORTH App-3', '2026-10-28', 'Wednesday', 508.00, 11066, 11066, 922, 209, 0.55, 2.43, '2pm-11pm', 135, 211),
  buildDailyRow('dl-g3-25', 'App promotion- BWORTH App-3', '2026-10-29', 'Thursday', 482.00, 12795, 12795, 856, 202, 0.56, 2.39, '1am-9am, 11am-12am', 132, 290),
  buildDailyRow('dl-g3-26', 'App promotion- BWORTH App-3', '2026-10-30', 'Friday', 427.77, 7821, 7821, 684, 207, 0.63, 2.07, '4am-2pm, 4pm-11pm', 171, 249),
  buildDailyRow('dl-g3-27', 'App promotion- BWORTH App-3', '2026-10-31', 'Saturday', 489.16, 9868, 9868, 843, 242, 0.58, 2.02, '7am-9pm', 168, 392),
  buildDailyRow('dl-g3-28', 'App promotion- BWORTH App-3', '2026-11-01', 'Sunday', 363.60, 8606, 8606, 737, 221, 0.49, 1.65, '1am-1pm', 167, 72),
  buildDailyRow('dl-g3-29', 'App promotion- BWORTH App-3', '2026-11-02', 'Monday', 198.39, 5092, 5092, 388, 77, 0.51, 2.58, '8am-11pm', 69, 363),
  buildDailyRow('dl-g3-30', 'App promotion- BWORTH App-3', '2026-11-03', 'Tuesday', 741.60, 22186, 22186, 1425, 256, 0.52, 2.90, '4am-1pm', 193, 73),
  buildDailyRow('dl-g3-31', 'App promotion- BWORTH App-3', '2026-11-04', 'Wednesday', 595.62, 17076, 17076, 1181, 263, 0.50, 2.26, '2am-7pm', 68, 377),
  buildDailyRow('dl-g3-32', 'App promotion- BWORTH App-3', '2026-11-05', 'Thursday', 431.96, 9689, 9689, 779, 241, 0.55, 1.79, '12pm-11pm', 226, 240),
  buildDailyRow('dl-g3-33', 'App promotion- BWORTH App-3', '2026-11-06', 'Friday', 7.58, 139, 139, 12, 3, 0.63, 2.53, '1am', 23, 6),
  buildDailyRow('dl-g3-34', 'App promotion- BWORTH App-3', '2026-11-07', 'Saturday', 1.53, 70, 70, 4, 1, 0.38, 1.53, '10pm', 11, 7),
  buildDailyRow('dl-g3-35', 'App promotion- BWORTH App-3', '2026-11-08', 'Sunday', 6.91, 240, 240, 11, 3, 0.63, 2.30, '10pm-11pm', 4, 8),
  buildDailyRow('dl-g3-36', 'App promotion- BWORTH App-3', '2026-11-10', 'Tuesday', 653.76, 15883, 15883, 10224, 249, 0.06, 2.63, '2pm-5pm', 172, 298),
  buildDailyRow('dl-g3-37', 'App promotion- BWORTH App-3', '2026-11-11', 'Wednesday', 217.52, 4476, 4476, 299, 67, 0.73, 3.25, '10pm-11pm', 66, 113),
  buildDailyRow('dl-g3-38', 'App promotion- BWORTH App-3', '2026-11-12', 'Thursday', 924.16, 27240, 27240, 1720, 407, 0.54, 2.27, '2pm-12am', 324, 495),
  buildDailyRow('dl-g3-39', 'App promotion- BWORTH App-3', '2026-11-13', 'Friday', 597.95, 19775, 19775, 1285, 286, 0.47, 2.09, '11am-12am', 225, 421),
  buildDailyRow('dl-g3-40', 'App promotion- BWORTH App-3', '2026-11-14', 'Saturday', 692.86, 22361, 22361, 1403, 324, 0.49, 2.14, '5am-12pm, 2pm-11pm', 252, 450),
  buildDailyRow('dl-g3-41', 'App promotion- BWORTH App-3', '2026-11-15', 'Sunday', 523.25, 14254, 14254, 914, 237, 0.57, 2.21, '6am-2pm', 192, 247),
  buildDailyRow('dl-g3-42', 'App promotion- BWORTH App-3', '2026-11-16', 'Monday', 984.41, 27816, 27816, 1734, 462, 0.57, 2.13, '11am-5pm', 298, 440),
  buildDailyRow('dl-g3-43', 'App promotion- BWORTH App-3', '2026-11-17', 'Tuesday', 896.55, 27746, 27746, 1551, 356, 0.58, 2.52, '11am-11pm', 274, 445),
  buildDailyRow('dl-g3-44', 'App promotion- BWORTH App-3', '2026-11-18', 'Wednesday', 488.78, 13513, 13513, 833, 215, 0.59, 2.27, '7am-11pm', 190, 317),
  buildDailyRow('dl-g3-45', 'App promotion- BWORTH App-3', '2026-11-19', 'Thursday', 363.00, 9463, 9463, 609, 163, 0.60, 2.23, '5am-12pm', 122, 158),
  buildDailyRow('dl-g3-46', 'App promotion- BWORTH App-3', '2026-11-20', 'Friday', 1025.00, 30442, 30442, 1679, 403, 0.61, 2.54, '11am-11pm', 293, 560),
  buildDailyRow('dl-g3-47', 'App promotion- BWORTH App-3', '2026-11-21', 'Saturday', 371.65, 11510, 11510, 668, 177, 0.56, 2.10, '1am-12pm', 132, 147),
  buildDailyRow('dl-g3-48', 'App promotion- BWORTH App-3', '2026-11-22', 'Sunday', 340.70, 10319, 10319, 646, 169, 0.53, 2.02, '7am-4pm', 153, 75),
  buildDailyRow('dl-g3-49', 'App promotion- BWORTH App-3', '2026-11-23', 'Monday', 483.03, 14733, 14733, 925, 230, 0.52, 2.10, '3pm-11pm', 166, 436),
  buildDailyRow('dl-g3-50', 'App promotion- BWORTH App-3', '2026-11-24', 'Tuesday', 397.93, 15581, 15581, 923, 272, 0.43, 1.46, '5am-8pm', 213, 263),
  buildDailyRow('dl-g3-51', 'App promotion- BWORTH App-3', '2026-11-25', 'Wednesday', 375.99, 13693, 13693, 825, 235, 0.46, 1.60, '7am-9pm', 179, 310),
  buildDailyRow('dl-g3-52', 'App promotion- BWORTH App-3', '2026-11-26', 'Thursday', 509.81, 19076, 19076, 1112, 292, 0.46, 1.75, '5am-10pm', 229, 287),
  buildDailyRow('dl-g3-53', 'App promotion- BWORTH App-3', '2026-11-27', 'Friday', 570.17, 23286, 23286, 1183, 290, 0.48, 1.97, '12pm-10pm', 202, 386),
  buildDailyRow('dl-g3-54', 'App promotion- BWORTH App-3', '2026-11-28', 'Saturday', 577.25, 24311, 24311, 1211, 302, 0.48, 1.91, '7am-11pm', 270, 0),
  buildDailyRow('dl-g3-55', 'App promotion- BWORTH App-3', '2026-11-29', 'Sunday', 550.23, 18790, 18790, 1090, 276, 0.50, 1.99, '6am-11pm', 184, 0),

  // =========================================================================
  // SHEET 4: Meta - BWORTH App promotion sep (Oct 5 – Nov 25, 2026)
  // =========================================================================
  buildDailyRow('dl-msep-1', 'BWORTH App promotion september', '2026-10-05', 'Monday', 157.03, 19291, 19116, 69, 0, 2.28, 0, '9am-12am'),
  buildDailyRow('dl-msep-2', 'BWORTH App promotion september', '2026-10-06', 'Tuesday', 687.52, 99044, 90345, 993, 0, 0.69, 0, '6am-12am'),
  buildDailyRow('dl-msep-3', 'BWORTH App promotion september', '2026-10-07', 'Wednesday', 510.92, 88490, 85642, 600, 0, 0.85, 0, '1am'),
  buildDailyRow('dl-msep-4', 'BWORTH App promotion september', '2026-10-08', 'Thursday', 331.95, 60422, 58115, 391, 0, 0.85, 0, '3am-10am, 11am-3pm'),
  buildDailyRow('dl-msep-5', 'BWORTH App promotion september', '2026-10-09', 'Friday', 355.00, 38604, 33622, 478, 0, 0.74, 0, '8pm-12am'),
  buildDailyRow('dl-msep-6', 'BWORTH App promotion september', '2026-10-10', 'Saturday', 799.45, 56558, 47322, 1319, 0, 0.61, 0, '6am-12am'),
  buildDailyRow('dl-msep-7', 'BWORTH App promotion september', '2026-10-11', 'Sunday', 510.65, 78581, 70959, 590, 0, 0.87, 0, '5am-11pm'),
  buildDailyRow('dl-msep-8', 'BWORTH App promotion september', '2026-10-12', 'Monday', 356.02, 65686, 62211, 428, 0, 0.83, 0, '2pm-10pm'),
  buildDailyRow('dl-msep-9', 'BWORTH App promotion september', '2026-10-13', 'Tuesday', 643.63, 109205, 101310, 792, 0, 0.81, 0, '4am-12am'),
  buildDailyRow('dl-msep-10', 'BWORTH App promotion september', '2026-10-14', 'Wednesday', 622.27, 100339, 97150, 723, 0, 0.86, 0, '4pm-11pm'),
  buildDailyRow('dl-msep-11', 'BWORTH App promotion september', '2026-10-15', 'Thursday', 439.71, 66180, 65148, 561, 0, 0.78, 0, '6am-11am, 7pm-11pm'),
  buildDailyRow('dl-msep-12', 'BWORTH App promotion september', '2026-10-16', 'Friday', 428.79, 64402, 63900, 493, 0, 0.87, 0, '6am-11pm'),
  buildDailyRow('dl-msep-13', 'BWORTH App promotion september', '2026-10-17', 'Saturday', 458.64, 41701, 37122, 317, 0, 1.45, 0, '12pm-10pm'),
  buildDailyRow('dl-msep-14', 'BWORTH App promotion september', '2026-10-18', 'Sunday', 249.75, 24107, 23185, 154, 0, 1.62, 0, '9pm-12am'),
  buildDailyRow('dl-msep-15', 'BWORTH App promotion september', '2026-10-19', 'Monday', 625.69, 51432, 48097, 452, 0, 1.38, 0, '1am-12am'),
  buildDailyRow('dl-msep-16', 'BWORTH App promotion september', '2026-10-20', 'Tuesday', 353.41, 39939, 36416, 344, 0, 1.03, 0, '1am-11pm'),
  buildDailyRow('dl-msep-17', 'BWORTH App promotion september', '2026-10-21', 'Wednesday', 465.93, 33884, 32374, 392, 0, 1.19, 0, '2pm-11pm'),
  buildDailyRow('dl-msep-18', 'BWORTH App promotion september', '2026-10-22', 'Thursday', 239.63, 20772, 19746, 170, 0, 1.41, 0, '3am-11pm'),
  buildDailyRow('dl-msep-19', 'BWORTH App promotion september', '2026-10-23', 'Friday', 753.88, 33511, 27567, 644, 0, 1.17, 0, '1am-12am'),
  buildDailyRow('dl-msep-20', 'BWORTH App promotion september', '2026-10-24', 'Saturday', 767.36, 41105, 33319, 724, 0, 1.06, 0, '1am-12am'),
  buildDailyRow('dl-msep-21', 'BWORTH App promotion september', '2026-10-25', 'Sunday', 589.75, 42060, 33708, 568, 0, 1.04, 0, '5am-12am'),
  buildDailyRow('dl-msep-22', 'BWORTH App promotion september', '2026-10-26', 'Monday', 532.61, 51958, 39447, 556, 0, 0.96, 0, '1am-12am'),
  buildDailyRow('dl-msep-23', 'BWORTH App promotion september', '2026-10-27', 'Tuesday', 358.31, 32768, 27845, 369, 0, 0.97, 0, '7am-11pm'),
  buildDailyRow('dl-msep-24', 'BWORTH App promotion september', '2026-10-28', 'Wednesday', 447.55, 49805, 33915, 506, 0, 0.88, 0, '5am-10pm'),
  buildDailyRow('dl-msep-25', 'BWORTH App promotion september', '2026-10-29', 'Thursday', 343.11, 42686, 32402, 390, 0, 0.88, 0, '12pm-12am'),
  buildDailyRow('dl-msep-26', 'BWORTH App promotion september', '2026-10-30', 'Friday', 713.22, 78665, 61806, 645, 0, 1.11, 0, '4am-12am'),
  buildDailyRow('dl-msep-27', 'BWORTH App promotion september', '2026-10-31', 'Saturday', 485.16, 59378, 46000, 485, 0, 1.00, 0, '5am-9pm, 1pm-10pm'),
  buildDailyRow('dl-msep-28', 'BWORTH App promotion september', '2026-11-01', 'Sunday', 443.79, 59689, 46456, 495, 0, 0.90, 0, '2am-12am'),
  buildDailyRow('dl-msep-29', 'BWORTH App promotion september', '2026-11-03', 'Tuesday', 543.46, 63541, 57963, 391, 0, 1.39, 0, '5am-10pm'),
  buildDailyRow('dl-msep-30', 'BWORTH App promotion september', '2026-11-04', 'Wednesday', 504.90, 57180, 55155, 396, 0, 1.28, 0, '5pm-11pm'),
  buildDailyRow('dl-msep-31', 'BWORTH App promotion september', '2026-11-05', 'Thursday', 747.90, 78597, 72478, 645, 0, 1.16, 0, '12pm-9pm'),
  buildDailyRow('dl-msep-32', 'BWORTH App promotion september', '2026-11-06', 'Friday', 200.65, 26368, 25850, 117, 0, 1.71, 0, '3am-9pm'),
  buildDailyRow('dl-msep-33', 'BWORTH App promotion september', '2026-11-10', 'Tuesday', 232.05, 26696, 24082, 272, 0, 0.85, 0, '6pm-12am'),
  buildDailyRow('dl-msep-34', 'BWORTH App promotion september', '2026-11-11', 'Wednesday', 370.12, 43995, 40392, 426, 0, 0.87, 0, '6am-1pm'),
  buildDailyRow('dl-msep-35', 'BWORTH App promotion september', '2026-11-12', 'Thursday', 601.61, 121905, 101693, 1015, 0, 0.59, 0, '4pm-12am'),
  buildDailyRow('dl-msep-36', 'BWORTH App promotion september', '2026-11-13', 'Friday', 813.10, 159084, 119956, 1437, 0, 0.57, 0, '1am-2am, 6am-12am'),
  buildDailyRow('dl-msep-37', 'BWORTH App promotion september', '2026-11-14', 'Saturday', 810.08, 206327, 158205, 1412, 0, 0.57, 0, '6am-12am'),
  buildDailyRow('dl-msep-38', 'BWORTH App promotion september', '2026-11-15', 'Sunday', 317.76, 85492, 74320, 530, 0, 0.60, 0, '7am-3pm'),
  buildDailyRow('dl-msep-39', 'BWORTH App promotion september', '2026-11-16', 'Monday', 306.27, 84638, 69732, 497, 0, 0.62, 0, '2pm-11pm'),
  buildDailyRow('dl-msep-40', 'BWORTH App promotion september', '2026-11-17', 'Tuesday', 575.57, 147113, 117090, 860, 0, 0.67, 0, '11am-12am'),
  buildDailyRow('dl-msep-41', 'BWORTH App promotion september', '2026-11-18', 'Wednesday', 63.00, 17782, 16708, 103, 0, 0.61, 0, '7am-9pm'),
  buildDailyRow('dl-msep-42', 'BWORTH App promotion september', '2026-11-20', 'Friday', 581.79, 166719, 152105, 799, 0, 0.73, 0, '2pm-12am'),
  buildDailyRow('dl-msep-43', 'BWORTH App promotion september', '2026-11-21', 'Saturday', 825.85, 100727, 84024, 1280, 0, 0.65, 0, '2pm-12am'),
  buildDailyRow('dl-msep-44', 'BWORTH App promotion september', '2026-11-22', 'Sunday', 282.88, 47199, 39957, 399, 0, 0.71, 0, '1am, 10am-5pm'),
  buildDailyRow('dl-msep-45', 'BWORTH App promotion september', '2026-11-23', 'Monday', 330.36, 30691, 26632, 418, 0, 0.79, 0, '6pm-12am'),
  buildDailyRow('dl-msep-46', 'BWORTH App promotion september', '2026-11-24', 'Tuesday', 585.16, 80726, 64282, 722, 0, 0.81, 0, '8am-10pm'),
  buildDailyRow('dl-msep-47', 'BWORTH App promotion september', '2026-11-25', 'Wednesday', 100.93, 10622, 9762, 96, 0, 1.05, 0, '7am-9am'),

  // =========================================================================
  // SHEET 5: Meta - BWorth Sales traffic (Oct 17 – Oct 20, 2026)
  // =========================================================================
  buildDailyRow('dl-mbt-1', 'BWORTH Traffic Campaign', '2026-10-17', 'Saturday', 572.55, 7888, 4473, 3304, 0, 2.32, 0, '10am-12am'),
  buildDailyRow('dl-mbt-2', 'BWORTH Traffic Campaign', '2026-10-18', 'Sunday', 210.95, 2524, 1254, 969, 0, 0.22, 0, '9pm-12pm'),
  buildDailyRow('dl-mbt-3', 'BWORTH Traffic Campaign', '2026-10-19', 'Monday', 614.70, 10058, 5019, 3405, 0, 0.18, 0, '1am-12am'),
  buildDailyRow('dl-mbt-4', 'BWORTH Traffic Campaign', '2026-10-20', 'Tuesday', 272.13, 7195, 4060, 1714, 0, 0.16, 0, '1am-11pm'),

  // =========================================================================
  // SHEET 6: Meta - SEEMEE sales 2 (Nov 3 – Nov 6, 2026)
  // =========================================================================
  buildDailyRow('dl-ss2-1', 'SEEMEE sales 2', '2026-11-03', 'Tuesday', 146.15, 9200, 9196, 100, 0, 1.46, 0, '10am-7pm'),
  buildDailyRow('dl-ss2-2', 'SEEMEE sales 2', '2026-11-04', 'Wednesday', 44.21, 1423, 1348, 21, 0, 2.11, 0, '6am-11pm'),
  buildDailyRow('dl-ss2-3', 'SEEMEE sales 2', '2026-11-05', 'Thursday', 579.56, 14374, 11988, 843, 0, 0.69, 0, 'All Day'),
  buildDailyRow('dl-ss2-4', 'SEEMEE sales 2', '2026-11-06', 'Friday', 41.43, 1170, 1073, 24, 0, 1.73, 0, '1am-9pm'),

  // =========================================================================
  // SHEET 7: Google - SEEMEE - Sales-Performance Max (Oct 31 – Nov 11, 2026)
  // =========================================================================
  buildDailyRow('dl-gpmax-1', 'SEEMEE - Sales-Performance Max', '2026-10-31', 'Saturday', 414.59, 5034, 5034, 642, 0, 0.65, 0, 'All Day'),
  buildDailyRow('dl-gpmax-2', 'SEEMEE - Sales-Performance Max', '2026-11-01', 'Sunday', 66.62, 719, 719, 125, 0, 0.53, 0, 'All Day'),
  buildDailyRow('dl-gpmax-3', 'SEEMEE - Sales-Performance Max', '2026-11-04', 'Wednesday', 365.42, 5665, 5665, 632, 0, 0.58, 0, 'All Day'),
  buildDailyRow('dl-gpmax-4', 'SEEMEE - Sales-Performance Max', '2026-11-05', 'Thursday', 795.56, 12252, 12252, 211, 0, 3.77, 0, 'All Day'),
  buildDailyRow('dl-gpmax-5', 'SEEMEE - Sales-Performance Max', '2026-11-06', 'Friday', 51.73, 547, 547, 31, 0, 1.67, 0, 'All Day'),
  buildDailyRow('dl-gpmax-6', 'SEEMEE - Sales-Performance Max', '2026-11-10', 'Tuesday', 790.77, 4154, 4154, 454, 0, 1.74, 0, 'All Day'),
  buildDailyRow('dl-gpmax-7', 'SEEMEE - Sales-Performance Max', '2026-11-11', 'Wednesday', 167.65, 2612, 2612, 272, 0, 0.62, 0, 'All Day'),

  // =========================================================================
  // SHEET 8: Meta - SEEMEE Sales Campaign october (Oct 17 – Oct 23, 2026)
  // =========================================================================
  buildDailyRow('dl-soct-1', 'SEEMEE Sales Campaign october', '2026-10-17', 'Saturday', 539.25, 2047, 1641, 232, 3, 2.32, 179.75, '11am-8pm'),
  buildDailyRow('dl-soct-2', 'SEEMEE Sales Campaign october', '2026-10-18', 'Sunday', 41.00, 152, 148, 6, 0, 6.83, 0, '10pm-12pm'),
  buildDailyRow('dl-soct-3', 'SEEMEE Sales Campaign october', '2026-10-19', 'Monday', 74.04, 257, 237, 31, 2, 2.39, 37.02, '1am-11pm'),
  buildDailyRow('dl-soct-4', 'SEEMEE Sales Campaign october', '2026-10-20', 'Tuesday', 521.75, 1156, 816, 276, 12, 1.89, 43.48, '1am-12am'),
  buildDailyRow('dl-soct-5', 'SEEMEE Sales Campaign october', '2026-10-21', 'Wednesday', 595.25, 1539, 1018, 326, 13, 1.83, 45.79, '3pm-5pm, 7pm-12am'),
  buildDailyRow('dl-soct-6', 'SEEMEE Sales Campaign october', '2026-10-22', 'Thursday', 180.08, 320, 166, 63, 3, 2.86, 60.03, '1am-7am'),
  buildDailyRow('dl-soct-7', 'SEEMEE Sales Campaign october', '2026-10-23', 'Friday', 561.67, 825, 517, 196, 14, 2.87, 40.12, '1am-12pm')
];

export const initialAppAcquisition = [
  { id: 'acq-1', date: '2026-04-26', allDevices: 4, india: 4, nepal: 0, notes: 'Rollout of release: Started rollout of 64 (64) at 100%.', loginCount: 0 },
  { id: 'acq-2', date: '2026-05-19', allDevices: 127, india: 127, nepal: 0, notes: 'Peak May acquisition spike', loginCount: 0 },
  { id: 'acq-3', date: '2026-05-20', allDevices: 118, india: 118, nepal: 0, notes: 'Rollout of release: Started rollout of 73 (73) at 100%.', loginCount: 0 },
  { id: 'acq-4', date: '2026-07-29', allDevices: 191, india: 191, nepal: 0, notes: 'July growth peak', loginCount: 0 },
  { id: 'acq-5', date: '2026-08-15', allDevices: 210, india: 210, nepal: 0, notes: 'August Independence Day spike', loginCount: 0 },
  { id: 'acq-6', date: '2026-09-23', allDevices: 171, india: 170, nepal: 0, notes: 'September App Promotion peak', loginCount: 0 },
  { id: 'acq-7', date: '2026-10-08', allDevices: 16, india: 16, nepal: 0, notes: 'Rollout of release: Started rollout of 95 (95) at 100%.', loginCount: 15 },
  { id: 'acq-8', date: '2026-10-19', allDevices: 163, india: 163, nepal: 0, notes: 'Rollout of release: Started rollout of 96 (96) at 100%.', loginCount: 55 },
  { id: 'acq-9', date: '2026-10-31', allDevices: 392, india: 392, nepal: 0, notes: 'Rollout of release: Started rollout of 103 (103) at 100%.', loginCount: 168 },
  { id: 'acq-10', date: '2026-11-01', allDevices: 72, india: 72, nepal: 0, notes: 'Rollout of release: Started rollout of 104 at 100%.', loginCount: 167 },
  { id: 'acq-11', date: '2026-11-12', allDevices: 495, india: 495, nepal: 0, notes: 'November peak acquisition', loginCount: 324 },
  { id: 'acq-12', date: '2026-11-17', allDevices: 445, india: 445, nepal: 0, notes: 'Rollout of release: Started rollout of 111 at 100%.', loginCount: 274 },
  { id: 'acq-13', date: '2026-11-20', allDevices: 560, india: 560, nepal: 0, notes: 'All-time high daily installs (560)', loginCount: 293 },
  { id: 'acq-14', date: '2026-11-27', allDevices: 386, india: 386, nepal: 0, notes: '', loginCount: 202 },
  { id: 'acq-15', date: '2026-11-28', allDevices: 0, india: 0, nepal: 0, notes: '', loginCount: 270 },
  { id: 'acq-16', date: '2026-11-29', allDevices: 0, india: 0, nepal: 0, notes: '', loginCount: 184 }
];
