export const CATEGORIES = [
  'Plumbing & Water',
  'Electrical & Lighting',
  'Furniture & Fixtures',
  'Doors, Windows & Locks',
  'Network & IT Infrastructure',
  'HVAC & Ventilation',
  'Sanitation & Civil Works',
  'Other',
]

export const CAMPUS_AREAS = [
  '4 Kilo (CNCS)',
  '6 Kilo (Main Campus)',
  '5 Kilo (AAiT)',
  'FBE Campus',
]

export const BUILDINGS = [
  { campusArea: '4 Kilo (CNCS)', name: 'New Building (Graduate & CS)', isDormitory: false },
  { campusArea: '4 Kilo (CNCS)', name: 'Science Library (Digital Library)', isDormitory: false },
  { campusArea: '4 Kilo (CNCS)', name: 'Academic Block A (Classrooms)', isDormitory: false },
  { campusArea: '4 Kilo (CNCS)', name: 'Academic Block B (Classrooms)', isDormitory: false },
  { campusArea: '4 Kilo (CNCS)', name: 'Computer Science Lab Building', isDormitory: false },
  { campusArea: '4 Kilo (CNCS)', name: 'Natural Science Lab Building', isDormitory: false },
  { campusArea: '4 Kilo (CNCS)', name: '4 Kilo Administration Building', isDormitory: false },
  { campusArea: '4 Kilo (CNCS)', name: '4 Kilo Student Cafeteria', isDormitory: false },
  { campusArea: '4 Kilo (CNCS)', name: '4 Kilo Male Dormitory - Block A', isDormitory: true },
  { campusArea: '4 Kilo (CNCS)', name: '4 Kilo Male Dormitory - Block B', isDormitory: true },
  { campusArea: '4 Kilo (CNCS)', name: '4 Kilo Female Dormitory', isDormitory: true },
  { campusArea: '6 Kilo (Main Campus)', name: 'Main Administration Building', isDormitory: false },
  { campusArea: '6 Kilo (Main Campus)', name: 'Kennedy Library', isDormitory: false },
  { campusArea: '6 Kilo (Main Campus)', name: 'Nelson Mandela Hall', isDormitory: false },
  { campusArea: '6 Kilo (Main Campus)', name: 'NCR Classroom Building', isDormitory: false },
  { campusArea: '6 Kilo (Main Campus)', name: '6 Kilo Student Cafeteria', isDormitory: false },
  { campusArea: '6 Kilo (Main Campus)', name: '6 Kilo Male Dormitory', isDormitory: true },
  { campusArea: '6 Kilo (Main Campus)', name: '6 Kilo Female Dormitory', isDormitory: true },
  { campusArea: '5 Kilo (AAiT)', name: 'AAiT Main Academic Block', isDormitory: false },
  { campusArea: '5 Kilo (AAiT)', name: 'AAiT Engineering Labs & Workshops', isDormitory: false },
  { campusArea: '5 Kilo (AAiT)', name: 'AAiT Library', isDormitory: false },
  { campusArea: '5 Kilo (AAiT)', name: '5 Kilo Student Dormitory', isDormitory: true },
  { campusArea: 'FBE Campus', name: 'FBE Academic Building', isDormitory: false },
  { campusArea: 'FBE Campus', name: 'FBE Library', isDormitory: false },
  { campusArea: 'FBE Campus', name: 'FBE Student Dormitory', isDormitory: true },
]

// Floor is text of up to 10 characters in the SRS; a short list matches Figure 3.9.
export const FLOORS = ['Ground', '1', '2', '3', '4', '5', '6']

export const EMPTY_REQUEST_VALUES = {
  title: '',
  description: '',
  category: '',
  campusArea: '',
  building: '',
  floor: '',
  room: '',
}

export const DESCRIPTION_MIN_LENGTH = 10
export const DESCRIPTION_MAX_LENGTH = 1000
export const TITLE_MAX_LENGTH = 100
export const PHOTO_MAX_SIZE_BYTES = 5 * 1024 * 1024

export function findBuilding(name) {
  return BUILDINGS.find((building) => building.name === name)
}

export function getBuildingsForArea(campusArea) {
  return BUILDINGS.filter((building) => building.campusArea === campusArea)
}

export function isDormitoryBuilding(name) {
  return Boolean(findBuilding(name)?.isDormitory)
}
