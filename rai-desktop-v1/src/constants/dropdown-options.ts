const DROPDOWN_OPTIONS = {
	'Road Infrastructure': {
		'Bridge and Flyovers': [
			'Bridge over Water Body (e.g., river, creek)',
			'Bridge over Railway (grade separation)',
			'Viaducts',
			'Bridge over Roadway (overpass/underpass)',
			'Pedestrian Bridge (footbridge)',
			'Temporary Construction Bridge'
		],
		'Tunnel structure': [
			'Tunnel Lining',
			'Tunnel portal structures',
			'Retaining walls',
			'Tunnel cross section',
			'Maintenance Walkways',
			'Tunnel invert and Drainage Channel',
			'Expansion Joints',
			'Bearings',
			'Culverts and Underdrains'
		],
		'Roadway and Traffic Systems': [
			'Footpath',
			'Pavement',
			'Traffic Lanes and Markings',
			'Signage',
			'Sign Structures',
			'Barriers and Guardrails',
			'Emergency Lay-bys'
		]
	},
	'Rail Infrastructure': {
		Station: [
			'Platform',
			'Ameneties Building',
			'Signage',
			'Access',
			'Shelters and Canopies',
			'Building services',
			'CCTVs',
			'Pedestrian Facilities'
		],
		'Signalling and Control Systems': [
			'Signal Mast',
			'Signal Gantry',
			'Combined overhead and signal gantry',
			'Maintenance Access',
			'Canopies',
			'Track circuits',
			'Axle Counters',
			'Point Machines',
			'Centralized Traffic control',
			'ETCS/CBTC Systems'
		],
		'Rail Bridge': ['Rail Bridge over Road', 'Rail Bridge over Water body'],
		'Electrification systems': [
			'Overhead line Equipment (OLE)',
			'Overhead structures',
			'Combined overhead and signal gantry',
			'Feeder Cables and Return Systems',
			'Substations'
		]
	},
	Power: {
		'High Voltage': [
			'Outdoor Substation (AIS/GIS)',
			'Switchyard (with circuit breakers, disconnectors)',
			'Transmission Tower Foundations'
		],
		Substation: [
			'Control Room (SCADA, protection panels)',
			'Battery Room (backup systems)',
			'Cable Trenches & Earth Grid'
		],
		Switchyard: [
			'Power Transformers',
			'Circuit Breakers',
			'Isolators / Disconnect Switches',
			'Current Transformers (CTs)',
			'Voltage Transformers (VTs) / Potential Transformers (PTs)',
			'Busbars',
			'Earth Switches',
			'Lightning Arresters',
			'Control and Relay Panels (CRPs)',
			'Protection Relays',
			'SCADA Systems',
			'Earthing Systems (Mat, Rods)',
			'Control Cables',
			'Instrument Cables',
			'Cable Trenches and Ducts',
			'Switchyard Structures (Gantries, Towers, Beams)',
			'Fencing and Security Systems',
			'Lighting Poles and Fixtures'
		]
	},
	Water: {
		'Stormwater Drainage systems': [
			'Stormwater Pump Station',
			'Retention Basin / Detention Tank',
			'Stormwater pipes',
			'Culverts',
			'Stormwater Pits',
			'Stormwater harvesting Systems',
			'Open Channels and swales',
			'Gross Pollutant Trap (GPT)'
		],
		'Dams and water storage systems': [
			'Concrete Dams',
			'Earth-fill Dams',
			'Spillways',
			'Outlets',
			'Reservoirs',
			'Concrete Embankments',
			'Soil embankments',
			'Control gates',
			'Valves'
		],
		'Water Supply systems': [
			'Wells and Boreholes-Ground water extraction',
			'Water Transmission mains',
			'Intakes and headworks',
			'Pumping Stations',
			'Clear water reservoir',
			'Distribution networks'
		],
		'Waste water Sewage systems': [
			'Gravity Sewer network',
			'Pressure Sewer network',
			'Manholes and inspection chambers',
			'Pumping lift station',
			'Wastewater treatment plant',
			'Outfalls',
			'Recycled water systems'
		],
		'Monitoring and Control Systems': [
			'SCADA systems (Supervisory Control and Data Acquisition)',
			'Flow meter and sensors',
			'Water quality monitoring stations',
			'Pressure reducing valves',
			'Smart meters and remote leak detectors'
		],
		'Water Treatment': [
			'Filtration Unit Building',
			'Chemical Dosing Room',
			'Sludge Dewatering Facility'
		]
	},
	'Commercial Buildings': {
		Structural: [
			'Steel Frame',
			'RC Frame',
			'Composite Decking',
			'Suspended Slabs',
			'Transfer Beams',
			'Post-tensioned Slabs'
		],
		Architectural: [
			'Curtain Wall Façade',
			'Open-plan Partitions',
			'Green Roof',
			'Atrium Glazing',
			'Suspended Ceilings',
			'Reception Lobbies',
			'Acoustic Wall Panels'
		],
		'Building Services (MEP)': [
			'HVAC (Ducted / VRV)',
			'Lighting System',
			'Fire Sprinklers',
			'Security & Access Control',
			'Grey Water Reuse',
			'Building Management System (BMS)',
			'Data Cabling and Server Rooms'
		],
		'Vertical Transportation': [
			'Passenger Elevators',
			'Fire-rated Stairwells',
			'Escalators',
			'Goods Lifts',
			'Lift Machine Rooms'
		],
		Foundations: [
			'Pile Foundation',
			'Raft Foundation',
			'Basement Retaining Walls',
			'Secant Pile Walls',
			'Foundation Pads under Core Walls'
		],
		'Fire & Life Safety': [
			'Fire Detection & Alarm',
			'Fire Hose Reels',
			'Emergency Exit Signage',
			'Pressurised Stairwells',
			'Smoke Extraction Fans'
		]
	},
	'Residential Buildings': {
		Structural: [
			'RC Frame (Low-rise/Mid-rise)',
			'Load-Bearing Masonry',
			'Precast Concrete Walls',
			'Slab-on-ground',
			'Retaining Walls',
			'Timber Roof Trusses'
		],
		Architectural: [
			'External Façade (Brick Veneer, Cladding)',
			'Internal Partition Walls',
			'Roof (Gable/Hip/Skillion)',
			'Balcony & Decking',
			'Windows & Glazing',
			'Garage Door Systems',
			'Kitchen & Bathroom Fit-outs'
		],
		'Building Services (MEP)': [
			'Electrical Wiring',
			'Hot/Cold Water System',
			'Split System HVAC',
			'Sewerage/Drainage',
			'Smoke Alarms',
			'Solar Hot Water Units',
			'Smart Home Systems'
		],
		Foundations: [
			'Slab-on-ground',
			'Strip Footings',
			'Pad Footings',
			'Bored Piers (for slope)'
		],
		'Fire & Life Safety': [
			'Smoke Detectors',
			'Fire-rated Walls',
			'Egress Routes',
			'Fire Doors',
			'Fire Blanket in Kitchens'
		]
	},
	'Industrial Buildings': {
		Structural: [
			'Steel Portal Frame',
			'RC Footings & Piers',
			'Long-span Trusses',
			'Precast Panels',
			'Crane-supporting Girders',
			'Roof Bracing Systems'
		],
		Architectural: [
			'Metal Cladding',
			'Roller Shutter Doors',
			'Insulated Roof Panels',
			'Service Yard Areas',
			'High-Speed Industrial Doors',
			'Mezzanine Office Pods'
		],
		'Building Services (MEP)': [
			'High Voltage Cabling',
			'Compressed Air Lines',
			'Gas Piping',
			'Roof-mounted Exhausts',
			'Industrial Drainage',
			'Overhead Lighting with Motion Sensors',
			'Rainwater Harvesting Tanks'
		],
		Foundations: [
			'Ground Beams',
			'Isolated Footings',
			'Industrial Slab-on-grade',
			'Heavy Equipment Pads',
			'Anchor Bolts for Machinery'
		],
		'Fire & Life Safety': [
			'Fire Water Tanks',
			'Sprinkler Pump Rooms',
			'Fire-rated Warehouse Walls',
			'Smoke Vents',
			'Dry-riser Inlets'
		]
	},
	'Institutional Buildings': {
		Structural: [
			'RC Framed Structure',
			'Composite Slabs',
			'Precast Wall Panels',
			'Steel Roof Trusses',
			'Seismic Expansion Joints'
		],
		Architectural: [
			'Acoustic Partition Walls',
			'Accessibility Ramps',
			'Skylights',
			'Security Grills',
			'Lecture Theatre Seating',
			'Wayfinding Signage',
			'Washroom Cubicles'
		],
		'Building Services (MEP)': [
			'Backup Generators',
			'Centralized HVAC',
			'Emergency Lighting',
			'Nurse Call System (Hospitals)',
			'Data & Communication Network',
			'Public Address System',
			'Access Control for Staff Rooms'
		],
		'Vertical Transportation': [
			'Bed Lifts (Hospitals)',
			'Accessible Lifts',
			'Service Lifts',
			'Firefighter Lifts',
			'Escalators in Large Auditoriums'
		],
		'Fire & Life Safety': [
			'Refuge Areas',
			'Smoke Control Systems',
			'Fire Alarm Interface with BMS',
			'Sprinkler Isolation Valves',
			'Manual Call Points'
		],
		Foundations: [
			'Deep Pile Foundations',
			'Raft Foundations',
			'Underpinning for Heritage Structures'
		]
	},
	Telecommunications: {
		'Fibre Optic': ['Fibre Optic Jointing Hut', 'Cable Route Manhole System'],
		'Control Room': [
			'Data Centre Control Room',
			'Network Operations Centre (NOC)'
		]
	},
	Mining: {
		'Vertical Structures': [
			'Processing Plant Tower',
			'Ore Bin Structure',
			'Ventilation Shaft Entry'
		],
		'Pump Station': ['Mine Dewatering Station', 'Slurry Pumping Facility']
	},
	'Waste Management': {
		'Pump Station': ['Leachate Pump Station', 'Sewage Lift Station'],
		'Control Room': [
			'Facility Operations Control Room',
			'Environmental Monitoring Room'
		]
	}
};
export default DROPDOWN_OPTIONS;
