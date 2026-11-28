export default async function handler(req, res) {
  // Allow Shopify or testing POST requests
  if (req.method !== "POST") {
    return res.status(200).json({ rates: [] });
  }

  try {
    const upstreamUrl = "https://foodpop-seven.vercel.app/api/delivery/getDistanceToNearestStore";

    // 1. Forward request to your colleague's existing API
    const response = await fetch(upstreamUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(req.body),
    });

    if (!response.ok) {
      console.error(`Upstream responded with status ${response.status}`);
      return res.status(200).json({ rates: [] });
    }

    const data = await response.json();

    // 2. Intercept and enrich the rates array
    if (data.rates && Array.isArray(data.rates)) {
      data.rates = data.rates.map((rate) => {
        const desc = rate.description || "";
        let storeTag = "";

        // Detect which store was chosen based on the description
        if (desc.includes("RS Puram") || desc.includes("R.S. Puram")) {
          storeTag = "RS_PURAM";
        } else if (desc.includes("Race Course") || desc.includes("Racecourse")) {
          storeTag = "RACE_COURSE";
        } else if (desc.includes("T Nagar") || desc.includes("T. Nagar")) {
          storeTag = "T_NAGAR";
        }

        // If a store was detected, update service_code and service_name
        let updatedCode = rate.service_code || "STORE_DELIVERY";
        let updatedName = rate.service_name || "Store Delivery";

        if (storeTag) {
          // Updates code to STORE_DELIVERY_RS_PURAM
          updatedCode = `${rate.service_code || "STORE_DELIVERY"}_${storeTag}`;
          // Also appends store name to the title: "Store Delivery - RS Puram"
          const readableStore = storeTag.replace("_", " ");
          updatedName = `${rate.service_name || "Store Delivery"} - ${readableStore}`;
        }

        return {
          ...rate,
          service_name: updatedName,
          service_code: updatedCode,
        };
      });
    }

    return res.status(200).json(data);
  } catch (error) {
    console.error("Proxy error:", error);
    return res.status(200).json({ rates: [] });
  }
}
