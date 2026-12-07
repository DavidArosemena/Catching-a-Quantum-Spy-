/*
 * observed.js — published data used by the story. Every row cites its source.
 * These are OBSERVATIONS from papers, kept separate from the simulation.
 * The same values are in data/observed.json for use outside the browser.
 */
(function (root) {
  root.QData = {
    // O1: default channel parameters, GYS experiment as listed in Table 1 of Ma, Qi, Zhao, Lo (2005)
    channelDefaults: {
      alpha: 0.21, ed: 0.033, Y0: 1.7e-6, etaDet: 0.045,
      source: "Ma, Qi, Zhao and Lo, \"Practical decoy state for quantum key distribution,\" Phys. Rev. A 72, 012326 (2005), Table 1 (GYS)",
      url: "https://arxiv.org/abs/quant-ph/0503005",
    },
    // O2: published fiber QKD experiments (distance, secret key rate). Different protocols and hardware.
    experiments: [
      { id: "li2023", year: 2023, km: 10, rateBps: 115.8e6, protocol: "decoy BB84 (time-bin)", fiber: "standard fiber",
        label: "Li et al. 2023", source: "Li et al., \"High-rate quantum key distribution exceeding 110 Mb/s,\" Nature Photonics 17, 416 (2023)",
        url: "https://www.nature.com/articles/s41566-023-01166-4" },
      { id: "boaron2018", year: 2018, km: 405, rateBps: 6.5, protocol: "three-state time-bin, one decoy", fiber: "ultralow-loss fiber",
        label: "Boaron et al. 2018", source: "Boaron et al., \"Secure quantum key distribution over 421 km of optical fiber,\" Phys. Rev. Lett. 121, 190502 (2018)",
        url: "https://doi.org/10.1103/PhysRevLett.121.190502" },
      { id: "wang2022", year: 2022, km: 833.8, rateBps: 0.014, protocol: "twin-field QKD", fiber: "ultralow-loss fiber",
        label: "Wang et al. 2022", source: "Wang et al., \"Twin-field quantum key distribution over 830-km fibre,\" Nature Photonics 16, 154 (2022)",
        url: "https://doi.org/10.1038/s41566-021-00928-2" },
    ],
    // O3: resource estimates for factoring RSA-2048 with Shor's algorithm
    threat: [
      { id: "ge2021", year: 2021, qubits: 20e6, runtime: "about 8 hours", qualifier: "",
        label: "Gidney and Ekerå", source: "Gidney and Ekerå, \"How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits,\" Quantum 5, 433 (2021)",
        url: "https://doi.org/10.22331/q-2021-04-15-433" },
      { id: "g2025", year: 2025, qubits: 1e6, runtime: "less than a week", qualifier: "fewer than",
        label: "Gidney", source: "Gidney, \"How to factor 2048 bit RSA integers with less than a million noisy qubits,\" arXiv:2505.15917 (2025)",
        url: "https://arxiv.org/abs/2505.15917" },
    ],
  };
})(typeof self !== "undefined" ? self : this);
