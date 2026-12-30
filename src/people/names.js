// Names for people you meet, and which voices fit them.

// ---------- who everybody is ----------
export const F1 =
    "Sita Asmita Puja Nisha Sabina Kabita Anju Rekha Srijana Maya Laxmi Sunita Bimala Kalpana Manisha Pramila Shova Gita Samjhana Roshani Binita Sarmila Ambika Durga Ganga Prativa Sushma Muna Karuna Smriti Aarati Deepa Indira Jamuna Kopila Mina Nirmala Parbati Rama Usha".split(
      " ",
    ),
  M1 =
    "Bikash Suman Rajan Dipesh Nabin Kiran Prakash Santosh Roshan Anil Ramesh Krishna Gopal Sanjay Binod Deepak Manoj Rabindra Sagar Umesh Bishnu Dinesh Hemant Ishwor Jeevan Kamal Laxman Madan Narayan Om Pawan Rajesh Shyam Tek Uttam Yubraj Arjun Bharat Chandra Govinda".split(
      " ",
    ),
  S1 =
    "Shrestha Gurung Tamang Adhikari Chaudhary Thapa Mahato Magar Poudel Kumal Dhakal Lamichhane Rai Limbu Bhandari Khadka Subedi Sapkota Tharu Bote Regmi Ghimire Aryal Pandey".split(
      " ",
    );

export const OLD = {
  m_topi: ["Hari Bahadur", "Dil Bahadur", "Man Bahadur", "Purna Bahadur"],
  f_elder: ["Dhan Maya", "Bishnu Maya", "Suntali", "Krishna Kumari"],
  m_sadhu: ["Baba Ram Das", "Baba Hari Giri"],
  m_tourist: ["Thomas", "Lukas", "Daniel", "Oliver", "Marco"],
  f_tourist: ["Emma", "Sophie", "Hannah", "Clara", "Julia"],
};

export const FEM = (b) => b[0] === "f" || (b[0] === "r" && b[1] === "_") || b.endsWith("_f"); // is this body a woman?

export const POOL = {
  f: ["f1", "f2", "f3", "f5", "f6", "f7", "f8", "f9"],
  m: ["m1", "m2", "m3", "m5", "m6", "m7", "m8", "m9", "m10", "m11"],
  fo: ["f4", "f10"],
  mo: ["m4", "m12"],
  tm: ["t1", "t3"],
  tf: ["t2", "t4"],
  sm: ["m2", "m7"],
  sf: ["f2", "f6"],
  cm: ["m3", "m8", "m11"],
  cf: ["f5", "f7"],
}; // recorded voices, by speaker
