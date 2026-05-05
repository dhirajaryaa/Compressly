##  App Name : "Compressly - Image Compressor"

compressly is fast, broswer based image compression tool that reduces images size without noticeable quality loss.

> Taget: developers, students, freelancres and casual users who need quick optimization.

## Goal
- Compress Images [instanty client side prefred]
- maintain visual quality
- no login reqired
- works on mobile + desktop
## Core Features[mvp]
- upload
	- Drag & Drop
	- file Pcker
	- support
		- JPG
		- PNG
		- webG
		- svg
		- jpeg
- compression
	- quality slider (0-100)
	- image size control box (width-height)
	- output format
		- same as original (if not specified by user)
		- convert to webp (if user mark)
- Preview
	- before vs after image
	- show
		- original size
		- compressed size
		- % reduciton
- Download
	- single click download

## Tech stack

- Next.js
- Tailwindcss[v4] - styling
- react-drop-zone - for image drag-an-drop feature
- browser-image-compression - for image compression 

## Ux Flow
1. Before selection image
	![[/before.png]]

2. After Image upload 
	![[/after.png]]

> Note - Use PNPM inetnet on npm 