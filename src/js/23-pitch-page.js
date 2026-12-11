/* ============================ landing ============================ */
const REDUCE = ()=>{ try{ return matchMedia('(prefers-reduced-motion:reduce)').matches; }catch(e){ return false; } };
function countUp(node,to,fmtFn){
  const f = fmtFn || (v=>Math.round(v).toLocaleString('en-US'));
  if(REDUCE()){ node.textContent=f(to); return; }
  const dur=1500, t0=performance.now();
  const step=now=>{
    const p=Math.min(1,(now-t0)/dur), e=1-Math.pow(1-p,3);
    node.textContent=f(to*e);
    if(p<1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
let pitchObs=null;
function revealIn(root){
  if(pitchObs){ pitchObs.disconnect(); pitchObs=null; }
  root.classList.add('rv-on');   /* content is hidden for the reveal only once this script runs */
  const fire = t=>{
    t.classList.add('in');
    t.querySelectorAll('[data-count]').forEach(n=>{
      if(n.dataset.done) return; n.dataset.done='1';
      countUp(n, parseFloat(n.dataset.count), n.dataset.suffix
        ? v=>v.toFixed(1)+n.dataset.suffix
        : undefined);
    });
    t.querySelectorAll('path.draw').forEach(p=>{
      try{ p.style.setProperty('--len', p.getTotalLength()); }catch(e){}
    });
  };
  if(!('IntersectionObserver' in window)){ root.querySelectorAll('.rv').forEach(fire); return; }
  pitchObs = new IntersectionObserver(ents=>{
    ents.forEach(e=>{ if(e.isIntersecting){ fire(e.target); pitchObs.unobserve(e.target); } });
  },{threshold:0.18, rootMargin:'0px 0px -40px 0px'});
  root.querySelectorAll('.rv').forEach(n=>pitchObs.observe(n));
}
/* pooled ROM across every motion-preserving construct — the landing curve */
function pooledRom(){
  return RADIO_TPS.map(k=>{
    const v=CASES.filter(c=>c.construct.mobile>0&&!['fusion','decomp'].includes(c.construct.family))
      .map(c=>romAt(c,k)).filter(x=>x!=null);
    return v.length>=3? mean(v) : null;
  });
}
/* ------------------------------------------------------------------
   INI MARK — the Institute of Neuro Innovation logo, vectorized from the
   artwork supplied by the foundation. Drawn with fill:currentColor so it
   inherits the surrounding text color (white on the dark panels, brand
   navy on light ones). Natural proportions are 1005 x 726.
   ------------------------------------------------------------------ */
const INI_PATH = "M 361 1 C 341 2, 338 3, 342 11 C 344 13, 345 17, 345 19 C 346 21, 348 24, 350 26 C 351 28, 354 32, 354 35 C 355 38, 357 42, 358 44 C 360 45, 362 49, 363 52 C 364 56, 367 61, 368 63 C 370 66, 372 70, 373 72 C 374 74, 375 78, 377 81 C 379 83, 381 88, 383 92 C 384 96, 386 100, 387 101 C 389 102, 391 106, 392 110 C 393 113, 394 116, 395 117 C 397 119, 402 129, 402 131 C 402 131, 403 133, 405 135 C 407 137, 409 141, 410 144 C 410 147, 413 151, 414 154 C 416 156, 419 161, 419 164 C 420 167, 423 171, 424 173 C 426 176, 428 180, 429 182 C 430 185, 431 189, 432 190 C 435 193, 438 198, 438 202 C 439 204, 441 207, 443 210 C 445 213, 447 217, 447 218 C 447 221, 448 224, 452 228 C 454 230, 456 234, 457 237 C 458 240, 460 244, 461 246 C 463 248, 465 252, 466 255 C 467 258, 469 262, 470 264 C 472 265, 474 270, 475 273 C 476 277, 478 281, 480 283 C 482 284, 483 288, 484 291 C 485 295, 487 298, 489 300 C 491 302, 493 306, 494 311 C 495 315, 497 319, 499 320 C 501 322, 502 325, 503 328 C 504 331, 506 335, 507 337 C 509 339, 511 343, 512 347 C 513 350, 516 355, 517 356 C 519 358, 521 362, 522 365 C 523 369, 525 373, 526 374 C 528 376, 530 379, 530 382 C 531 385, 533 389, 534 391 C 536 392, 538 397, 540 402 C 542 406, 544 411, 546 412 C 547 413, 548 415, 548 415 C 548 417, 552 427, 553 428 C 556 431, 558 435, 559 440 C 560 443, 562 446, 563 446 C 564 447, 566 451, 568 456 C 570 460, 572 464, 573 466 C 574 467, 576 471, 577 475 C 579 479, 581 483, 582 484 C 583 484, 585 488, 586 492 C 587 496, 589 500, 591 501 C 592 502, 594 507, 596 510 C 597 514, 599 519, 601 521 C 603 523, 604 525, 604 526 C 604 528, 608 537, 611 539 C 612 540, 613 543, 614 544 C 614 548, 619 557, 620 557 C 620 558, 622 561, 624 565 C 625 569, 628 574, 629 576 C 631 577, 633 581, 633 584 C 634 587, 636 590, 637 591 C 639 593, 640 596, 643 604 C 644 606, 646 609, 648 612 C 649 615, 651 618, 651 620 C 652 621, 654 626, 656 630 C 659 633, 661 638, 662 640 C 662 642, 663 645, 665 647 C 667 648, 669 652, 670 654 C 670 657, 672 660, 673 662 C 675 663, 677 667, 679 670 C 685 681, 699 693, 707 693 C 708 693, 710 694, 711 695 C 715 698, 731 692, 742 683 C 752 675, 751 675, 754 670 C 755 667, 758 664, 759 663 C 761 662, 763 659, 764 658 C 764 656, 767 653, 769 650 C 770 648, 772 644, 773 642 C 774 640, 776 636, 778 634 C 780 631, 784 622, 784 619 C 784 618, 785 616, 787 615 C 789 613, 790 609, 791 605 C 792 601, 794 596, 796 593 C 799 586, 800 581, 797 580 C 795 578, 792 581, 790 585 C 789 586, 787 588, 786 588 C 785 588, 783 589, 782 591 C 779 597, 769 599, 756 597 C 749 596, 749 595, 746 592 C 745 590, 742 586, 740 584 C 739 582, 736 577, 735 574 C 735 571, 733 568, 732 567 C 731 566, 729 562, 727 557 C 725 553, 722 548, 721 547 C 719 545, 718 542, 717 539 C 716 536, 715 532, 714 531 C 712 530, 710 525, 708 522 C 707 518, 704 513, 703 511 C 701 509, 699 505, 698 502 C 697 499, 696 495, 694 494 C 692 492, 690 488, 689 485 C 689 482, 686 478, 685 476 C 683 474, 681 470, 680 467 C 680 464, 677 460, 676 457 C 674 455, 672 451, 671 448 C 670 445, 668 441, 666 439 C 664 438, 662 434, 661 431 C 661 428, 659 424, 657 422 C 656 421, 654 416, 652 412 C 651 409, 649 405, 647 404 C 646 402, 644 399, 643 395 C 642 391, 640 387, 638 385 C 636 383, 634 379, 634 376 C 633 374, 631 369, 629 367 C 627 364, 624 359, 623 355 C 622 352, 620 348, 618 348 C 617 347, 616 345, 615 342 C 615 340, 614 337, 612 335 C 608 329, 606 325, 605 321 C 604 318, 602 315, 601 313 C 599 311, 597 307, 596 304 C 596 301, 593 296, 591 293 C 589 290, 587 287, 587 286 C 587 284, 585 281, 584 279 C 582 276, 579 272, 578 269 C 577 266, 575 262, 573 259 C 571 256, 569 251, 568 249 C 567 247, 565 243, 563 240 C 562 238, 560 234, 559 231 C 558 229, 557 225, 555 224 C 554 222, 551 218, 550 214 C 549 211, 547 207, 546 206 C 545 206, 543 202, 541 198 C 540 194, 537 188, 535 186 C 533 183, 532 179, 531 177 C 530 175, 529 172, 527 169 C 525 167, 524 165, 523 163 C 523 160, 518 151, 517 151 C 517 150, 515 147, 513 143 C 512 139, 510 135, 508 133 C 507 131, 505 127, 503 123 C 502 120, 500 115, 498 114 C 497 112, 495 109, 495 106 C 494 104, 493 100, 490 97 C 488 95, 486 90, 485 88 C 484 85, 482 81, 480 79 C 479 77, 476 73, 476 70 C 475 67, 472 63, 471 60 C 469 58, 467 54, 466 51 C 465 48, 464 44, 462 43 C 461 41, 458 36, 457 32 C 455 28, 452 23, 451 22 C 449 20, 448 18, 448 17 C 448 16, 447 13, 445 10 C 442 4, 439 2, 430 1 C 418 1, 375 0, 361 1 M 861 1 C 839 2, 838 2, 836 8 C 835 10, 834 12, 833 13 C 831 15, 830 18, 827 28 C 826 30, 825 33, 823 36 C 822 38, 820 43, 819 47 C 818 50, 816 54, 815 56 C 812 58, 811 61, 809 68 C 809 71, 807 76, 805 78 C 803 81, 801 86, 800 89 C 799 93, 797 98, 795 100 C 793 103, 792 107, 791 110 C 790 113, 789 117, 787 120 C 785 122, 783 128, 782 131 C 781 135, 779 139, 778 140 C 775 144, 773 148, 772 154 C 771 156, 770 160, 768 162 C 767 165, 765 169, 764 173 C 763 176, 761 180, 759 182 C 757 185, 755 189, 753 198 C 752 200, 751 203, 750 205 C 748 206, 746 211, 745 216 C 743 220, 741 225, 740 226 C 738 229, 735 236, 735 239 C 735 241, 734 243, 733 245 C 729 251, 726 256, 726 258 C 726 261, 723 267, 720 271 C 719 272, 717 277, 716 282 C 715 286, 713 291, 712 292 C 710 293, 708 298, 707 302 C 706 305, 704 310, 702 312 C 701 315, 699 319, 698 323 C 697 328, 695 332, 693 334 C 691 336, 690 338, 689 340 C 688 348, 686 351, 683 356 C 682 359, 679 364, 679 367 C 678 370, 676 374, 674 376 C 667 386, 667 406, 674 414 C 676 415, 678 419, 679 422 C 681 429, 684 434, 686 437 C 687 438, 688 441, 689 444 C 690 448, 692 451, 693 452 C 695 454, 699 462, 699 464 C 699 465, 700 467, 702 469 C 704 471, 706 475, 707 478 C 708 480, 710 484, 711 486 C 713 488, 715 493, 716 496 C 717 500, 719 504, 721 506 C 723 508, 725 513, 727 517 C 728 521, 730 524, 730 524 C 731 524, 735 531, 735 535 C 736 537, 738 540, 740 542 C 742 544, 744 548, 745 551 C 746 554, 747 556, 752 561 C 758 566, 759 567, 762 564 C 770 555, 770 554, 773 546 C 774 541, 776 536, 778 534 C 780 531, 781 528, 782 523 C 783 520, 785 516, 786 515 C 789 511, 791 507, 792 501 C 793 497, 794 494, 796 491 C 798 489, 800 486, 800 484 C 803 473, 804 470, 806 469 C 807 468, 808 466, 809 461 C 810 457, 813 452, 814 449 C 816 447, 818 441, 820 437 C 821 433, 823 429, 824 428 C 825 426, 827 422, 828 417 C 830 412, 832 407, 833 405 C 835 404, 836 400, 837 398 C 839 391, 842 384, 844 382 C 845 380, 846 376, 847 373 C 848 369, 850 364, 852 363 C 853 361, 855 357, 856 353 C 857 349, 859 344, 861 341 C 863 339, 864 337, 864 336 C 864 334, 869 320, 871 317 C 873 315, 875 311, 875 308 C 876 304, 878 300, 880 298 C 882 296, 883 292, 884 289 C 885 287, 885 284, 885 282 C 886 281, 887 279, 889 277 C 891 274, 892 271, 893 267 C 894 261, 897 255, 899 253 C 900 252, 902 249, 903 245 C 904 240, 905 236, 907 234 C 909 232, 911 227, 912 222 C 914 217, 915 213, 916 213 C 917 213, 921 205, 922 201 C 922 198, 923 195, 929 185 C 930 184, 931 180, 932 177 C 932 174, 934 170, 936 167 C 938 165, 940 160, 941 156 C 941 153, 943 148, 945 147 C 946 145, 948 140, 949 136 C 951 131, 953 126, 954 125 C 956 123, 958 119, 959 115 C 959 112, 962 106, 964 104 C 967 99, 967 97, 969 88 C 970 86, 971 84, 973 82 C 974 81, 976 76, 978 71 C 979 67, 981 63, 982 61 C 983 60, 985 56, 985 53 C 986 50, 989 44, 991 40 C 993 36, 995 30, 996 28 C 999 20, 1001 16, 1003 14 C 1006 11, 1006 5, 1002 2 C 999 0, 909 -1, 861 1 M 284 30 C 281 31, 278 33, 276 34 C 274 36, 271 38, 269 39 C 266 40, 264 42, 263 44 C 261 46, 260 48, 259 48 C 258 49, 254 52, 251 56 C 248 61, 246 64, 245 64 C 245 65, 243 67, 242 70 C 241 73, 240 76, 238 77 C 235 79, 234 82, 233 87 C 232 90, 231 92, 230 93 C 228 94, 226 97, 225 102 C 223 106, 221 111, 219 113 C 218 116, 216 120, 215 124 C 214 128, 213 131, 211 133 C 208 136, 208 137, 211 139 C 215 142, 218 141, 223 136 C 228 131, 238 125, 243 124 C 251 123, 267 135, 270 145 C 271 148, 274 152, 276 154 C 277 156, 279 160, 280 162 C 280 164, 282 169, 284 172 C 286 175, 288 179, 289 181 C 289 184, 291 187, 293 189 C 295 191, 297 195, 298 199 C 299 203, 301 207, 303 209 C 305 210, 307 214, 308 216 C 308 219, 311 224, 313 227 C 315 230, 317 235, 318 237 C 318 240, 319 242, 321 244 C 324 247, 326 251, 327 258 C 328 260, 329 261, 330 261 C 332 262, 335 269, 336 274 C 337 275, 338 279, 340 281 C 342 283, 344 288, 345 290 C 346 292, 347 296, 348 297 C 350 298, 352 303, 354 307 C 355 310, 358 315, 359 317 C 361 319, 363 323, 364 326 C 364 329, 366 333, 368 334 C 369 335, 371 339, 372 342 C 373 345, 375 349, 377 352 C 379 356, 382 360, 382 362 C 383 365, 385 368, 386 370 C 389 374, 393 382, 393 385 C 393 385, 394 387, 396 389 C 398 391, 399 393, 399 394 C 399 396, 404 406, 408 411 C 409 412, 410 415, 411 417 C 411 419, 413 423, 414 424 C 416 426, 418 431, 419 434 C 421 438, 423 443, 425 445 C 427 447, 428 450, 429 453 C 429 455, 430 458, 431 459 C 434 461, 439 472, 439 474 C 439 475, 440 477, 441 478 C 444 480, 447 485, 447 489 C 448 491, 450 495, 452 498 C 454 501, 456 505, 456 507 C 457 509, 459 512, 461 515 C 463 518, 465 522, 466 525 C 466 527, 468 531, 470 532 C 471 533, 473 538, 474 541 C 476 545, 478 550, 480 552 C 482 554, 484 558, 484 561 C 485 563, 487 568, 489 570 C 491 572, 493 577, 494 580 C 495 583, 497 587, 499 589 C 501 591, 502 595, 503 597 C 504 600, 505 603, 507 604 C 508 605, 510 609, 512 613 C 513 617, 515 622, 517 623 C 519 626, 522 632, 522 635 C 522 636, 524 639, 526 642 C 528 644, 530 648, 530 649 C 531 651, 533 655, 535 659 C 537 662, 540 667, 540 670 C 541 673, 543 677, 545 678 C 547 680, 548 683, 549 686 C 550 689, 552 693, 554 696 C 556 699, 558 703, 559 705 C 560 710, 569 721, 572 723 C 577 724, 664 723, 665 722 C 668 720, 667 716, 665 710 C 663 707, 661 702, 660 700 C 659 698, 658 694, 656 693 C 655 692, 653 688, 652 686 C 651 683, 649 679, 648 677 C 646 674, 644 670, 643 666 C 642 663, 639 658, 638 657 C 636 655, 634 651, 634 648 C 633 645, 631 641, 629 639 C 627 637, 625 632, 624 629 C 623 626, 620 621, 619 619 C 617 616, 615 612, 615 610 C 614 608, 613 605, 612 604 C 609 601, 606 595, 606 594 C 606 591, 603 586, 600 582 C 598 580, 597 577, 596 575 C 596 571, 595 569, 591 565 C 590 564, 588 560, 587 556 C 586 553, 584 549, 583 548 C 581 547, 579 543, 579 540 C 578 537, 575 532, 573 529 C 571 525, 569 521, 569 520 C 568 519, 566 515, 564 511 C 562 507, 560 503, 559 501 C 558 498, 556 495, 554 492 C 553 490, 551 486, 550 483 C 549 481, 547 476, 545 473 C 543 471, 541 467, 540 464 C 540 462, 538 458, 536 456 C 534 454, 533 452, 533 451 C 533 449, 529 441, 525 436 C 524 434, 523 431, 522 428 C 521 426, 520 423, 518 421 C 517 419, 515 415, 514 412 C 511 406, 509 402, 507 399 C 506 398, 504 395, 504 392 C 503 390, 500 385, 499 382 C 497 380, 495 377, 495 377 C 495 373, 492 367, 489 364 C 488 362, 486 359, 485 357 C 485 353, 483 350, 480 346 C 478 344, 477 340, 476 338 C 475 335, 473 331, 471 329 C 470 326, 467 322, 466 319 C 466 316, 464 312, 462 311 C 460 309, 458 305, 457 301 C 456 298, 454 293, 452 291 C 451 289, 448 285, 448 282 C 447 279, 445 275, 443 273 C 441 271, 439 267, 439 265 C 438 262, 436 258, 434 255 C 432 253, 430 248, 429 245 C 428 242, 426 238, 425 237 C 423 236, 422 234, 422 233 C 422 231, 417 221, 413 216 C 412 213, 410 210, 410 208 C 410 207, 408 204, 406 201 C 404 198, 402 193, 401 190 C 400 187, 398 183, 396 182 C 395 181, 393 177, 392 173 C 391 169, 389 165, 387 164 C 386 163, 384 158, 383 155 C 381 151, 379 147, 377 145 C 375 143, 374 140, 374 139 C 374 137, 373 134, 368 127 C 367 125, 364 120, 364 118 C 363 115, 361 112, 360 110 C 358 109, 356 105, 355 101 C 354 97, 352 93, 351 92 C 348 90, 346 86, 346 83 C 346 82, 344 78, 342 75 C 340 71, 337 67, 337 65 C 336 63, 334 60, 331 57 C 329 54, 327 51, 327 51 C 327 50, 320 42, 317 39 C 310 33, 308 32, 306 31 C 302 29, 288 29, 284 30 M 244 162 C 243 163, 242 165, 242 166 C 242 166, 241 168, 239 170 C 237 172, 236 175, 235 177 C 234 180, 233 183, 233 185 C 233 187, 231 190, 229 193 C 227 195, 225 200, 224 205 C 223 209, 221 213, 221 213 C 218 214, 216 219, 215 227 C 213 231, 212 234, 211 236 C 209 237, 208 241, 206 245 C 206 248, 203 254, 202 257 C 200 259, 198 265, 196 268 C 195 272, 193 277, 192 279 C 189 283, 187 287, 187 292 C 186 293, 185 297, 183 300 C 180 305, 178 309, 176 316 C 175 319, 173 323, 172 324 C 170 326, 169 329, 169 332 C 168 334, 166 339, 164 343 C 162 347, 160 352, 159 356 C 158 360, 156 363, 156 364 C 153 367, 150 373, 149 379 C 148 382, 147 386, 145 387 C 143 389, 142 393, 140 398 C 140 401, 138 405, 137 406 C 135 409, 132 415, 131 422 C 130 426, 128 430, 126 431 C 125 432, 123 437, 122 440 C 121 444, 119 449, 118 451 C 115 455, 112 463, 112 466 C 112 467, 110 470, 108 473 C 106 476, 104 481, 103 485 C 102 489, 100 493, 99 495 C 97 497, 95 503, 94 507 C 92 512, 90 516, 89 517 C 88 518, 87 521, 86 524 C 85 527, 83 533, 81 538 C 78 542, 76 547, 76 549 C 75 551, 73 556, 70 561 C 68 565, 66 570, 65 573 C 65 575, 63 579, 62 581 C 60 583, 59 586, 58 588 C 56 597, 55 600, 52 604 C 50 606, 48 610, 47 614 C 46 618, 44 622, 43 624 C 41 626, 39 630, 38 634 C 38 638, 35 643, 33 647 C 31 651, 29 654, 29 656 C 29 659, 26 666, 24 669 C 22 671, 21 675, 20 678 C 19 682, 17 687, 15 689 C 13 692, 11 696, 10 700 C 10 703, 8 708, 6 710 C 3 715, 3 720, 7 722 C 11 723, 163 724, 166 722 C 171 719, 176 712, 179 702 C 179 699, 181 695, 182 693 C 184 692, 186 688, 187 685 C 189 677, 193 669, 194 669 C 194 669, 195 666, 196 662 C 197 657, 199 654, 201 650 C 204 647, 205 644, 206 640 C 207 637, 208 632, 210 631 C 213 627, 214 624, 216 617 C 216 614, 218 610, 220 608 C 222 605, 224 601, 224 598 C 225 594, 228 588, 230 584 C 232 580, 234 577, 234 576 C 234 575, 236 570, 238 566 C 241 561, 244 555, 244 552 C 245 549, 247 545, 248 543 C 250 540, 252 536, 253 533 C 254 529, 256 524, 258 522 C 260 519, 261 516, 261 515 C 261 512, 264 505, 267 502 C 268 500, 270 495, 271 491 C 272 486, 275 481, 276 479 C 278 477, 279 473, 280 470 C 281 467, 283 463, 284 461 C 286 458, 288 453, 290 448 C 291 443, 294 438, 295 436 C 297 434, 298 431, 299 427 C 300 421, 302 417, 306 413 C 307 411, 308 408, 308 405 C 309 402, 310 399, 312 397 C 315 393, 318 386, 318 384 C 318 382, 322 373, 324 370 C 325 369, 326 365, 327 363 C 328 361, 329 356, 331 353 C 335 347, 340 331, 340 327 C 340 325, 339 321, 338 318 C 336 315, 335 312, 335 311 C 335 310, 333 308, 332 305 C 330 303, 328 299, 328 297 C 327 294, 323 287, 320 285 C 320 284, 319 281, 318 278 C 317 275, 314 270, 312 268 C 310 265, 309 263, 309 261 C 309 259, 307 256, 305 252 C 303 249, 300 244, 299 241 C 298 238, 296 234, 294 232 C 293 231, 291 227, 290 224 C 289 221, 287 217, 286 215 C 282 209, 280 206, 280 203 C 280 202, 279 199, 277 197 C 275 195, 273 192, 272 188 C 271 185, 268 181, 267 179 C 265 177, 263 174, 262 172 C 260 166, 259 165, 254 162 C 249 158, 247 158, 244 162";
const INI_BRAND = '#204A74';
function iniMark(px, cls){
  const h = Math.round(px*726/1005);
  return `<svg class="inimark ${cls||''}" width="${px}" height="${h}" viewBox="0 0 1005 726"
    role="img" aria-label="Institute of Neuro Innovation">
    <path d="${INI_PATH}" fill="currentColor"/></svg>`;
}
function iniLockup(px){
  return `<span class="inilock"><span class="inilogo">${iniMark(px||62)}</span>
    <span class="iniwm"><i>Institute of Neuro Innovation</i></span></span>`;
}
/* The node-network motif from the Institute's own site, drawn deterministically. */
function heroNet(){
  const W=600,H=460;
  const seed=mulberry32(20260211);
  const pts=[];
  for(let i=0;i<18;i++) pts.push({x:40+seed()*(W-80), y:30+seed()*(H-60), r:1.6+seed()*2.6});
  const edges=[];
  pts.forEach((p,i)=>{
    const near=pts.map((q,j)=>({j,d:Math.hypot(p.x-q.x,p.y-q.y)}))
      .filter(o=>o.j!==i).sort((a,b)=>a.d-b.d).slice(0,2);
    near.forEach(o=>{ if(o.d<190 && !edges.some(e=>(e[0]===o.j&&e[1]===i))) edges.push([i,o.j]); });
  });
  const lines=edges.map(([a,b])=>
    `<line x1="${pts[a].x.toFixed(1)}" y1="${pts[a].y.toFixed(1)}" x2="${pts[b].x.toFixed(1)}" y2="${pts[b].y.toFixed(1)}" stroke="#44afbe" stroke-width="0.7" opacity="0.38"/>`).join('');
  const dots=pts.map((p,i)=>
    `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r.toFixed(1)}" fill="${i%4===0?'#3fd7a7':'#44afbe'}" opacity="${(0.45+ (i%3)*0.18).toFixed(2)}"/>`).join('');
  return `<div class="net" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMin slice">${lines}${dots}</svg></div>`;
}
function heroSpine(){
  const V=[63,103,143,183,223,263], h=26, x=80, w=64;
  const body = y => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#17333f" stroke="#2f5765" stroke-width="1.2"/>`;
  const disc = (y,fill,o) => `<rect x="${x+3}" y="${y}" width="${w-6}" height="14" rx="4" fill="${fill}" opacity="${o||1}"/>`;
  return `
  <svg viewBox="0 0 224 330" role="img" aria-label="A spine with one mobile disc replacement and one fused level">
    <g class="upper">
      ${body(V[0])}${disc(V[0]+h,'#365160')}
      ${body(V[1])}
      <g class="pulse"><rect x="${x+1}" y="${V[1]+h-1}" width="${w-2}" height="16" rx="5" fill="none" stroke="#d03b3b" stroke-width="1.6"/></g>
      ${disc(V[1]+h,'#365160')}
      ${body(V[2])}
    </g>
    ${disc(V[2]+h,'#3fd7a7')}
    <circle cx="112" cy="176" r="3.2" fill="#0d2b26"/>
    ${body(V[3])}
    ${disc(V[3]+h,'#d9622e')}
    <rect x="${x-9}" y="${V[3]+6}" width="5" height="50" rx="2.5" fill="#d9622e" opacity=".85"/>
    <rect x="${x+w+4}" y="${V[3]+6}" width="5" height="50" rx="2.5" fill="#d9622e" opacity=".85"/>
    ${body(V[4])}
    <g class="pulse"><rect x="${x+1}" y="${V[4]+h-1}" width="${w-2}" height="16" rx="5" fill="none" stroke="#d03b3b" stroke-width="1.6"/></g>
    ${disc(V[4]+h,'#365160')}
    ${body(V[5])}
    <text class="cap" x="172" y="180" fill="#3fd7a7">Mobile</text>
    <text class="cap" x="172" y="220" fill="#e89168">Fused</text>
    <text class="cap" x="68" y="140" fill="#e08b8b" text-anchor="end">Adjacent</text>
    <text class="cap" x="68" y="260" fill="#e08b8b" text-anchor="end">Adjacent</text>
  </svg>`;
}
function romCurveSvg(){
  const vals = pooledRom();
  const W=820,H=240,M={t:22,r:30,b:34,l:40};
  const hi=11, pts=[];
  vals.forEach((v,i)=>{ if(v==null) return;
    pts.push([M.l+i*(W-M.l-M.r)/(RADIO_TPS.length-1), M.t+(H-M.t-M.b)*(1-v/hi)]); });
  const d = pts.map((p,i)=>`${i?'L':'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const peak = pts[3] || pts[pts.length-1];
  const grid = [0,1,2,3].map(i=>{const y=M.t+(H-M.t-M.b)*i/3, v=hi*(1-i/3);
    return `<line x1="${M.l}" x2="${W-M.r}" y1="${y}" y2="${y}" stroke="var(--grid)" stroke-width="1"/>
      <text x="${M.l-8}" y="${y+4}" fill="var(--muted)" font-size="10.5" text-anchor="end">${v.toFixed(0)}</text>`;}).join('');
  const xl = RADIO_TPS.map((k,i)=>{
    const x=M.l+i*(W-M.l-M.r)/(RADIO_TPS.length-1);
    return `<text x="${x}" y="${H-M.b+18}" fill="var(--muted)" font-size="11" text-anchor="middle">${TP[k].label}</text>`;}).join('');
  const dots = pts.map(p=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.6" fill="var(--s1)"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pooled segmental range of motion over ten years">
    ${grid}${xl}
    <rect x="${peak[0]}" y="${M.t}" width="${W-M.r-peak[0]}" height="${H-M.t-M.b}" fill="var(--s2)" opacity=".055"/>
    <path class="draw" d="${d}" fill="none" stroke="var(--s1)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="fadein">${dots}
      <line x1="${peak[0]}" x2="${peak[0]}" y1="${M.t}" y2="${H-M.b}" stroke="var(--baseline)" stroke-width="1" stroke-dasharray="3 3"/>
      <text x="${peak[0]+9}" y="${M.t+13}" fill="var(--ink-2)" font-size="11.5" font-weight="600">Peak at 24 months</text>
      <text x="${peak[0]+9}" y="${M.t+29}" fill="var(--muted)" font-size="11.5">then a decline nobody has explained</text>
      <text x="${M.l}" y="${M.t-7}" fill="var(--muted)" font-size="10.5">degrees, flexion-extension</text>
    </g>
  </svg>`;
}
function renderPitch(){
  const hybridN = CASES.filter(c=>c.construct.hybrid||c.construct.family==='multi_arthro').length;
  const analyzes = [
    [ICON.rotate,'Segmental motion and center of rotation',
     'Range of motion at every level from flexion and extension films, and whether each level moves around a physiological axis.'],
    [ICON.clock,'How long motion lasts',
     'Ten-year tracking of preserved motion, heterotopic ossification grade and time to ankylosis for every mobile level.'],
    [ICON.alert,'Adjacent segment disease and reoperation',
     'Degeneration, symptoms and surgery at the levels above and below each construct, recorded as dated events.'],
    [ICON.survey,'Patient-reported outcomes',
     'NDI, ODI, pain and EQ-5D from baseline to ten years, with the share of patients reaching a clinically meaningful improvement.'],
    [ICON.spine,'Sagittal alignment',
     'Cervical and lumbar parameters such as T1 slope, SVA and PI–LL before and after surgery, measured from the films.'],
    [ICON.compare,'Devices and constructs compared',
     'Disc against disc, hybrid constructs, and disc plus facet replacement, each set against a fusion comparator arm.'],
  ];
  const node = el('div',{class:'pitch'},
    /* ---------- hero ---------- */
    el('div',{class:'hero'},
      el('div',{html:heroNet()}),
      el('div',{class:'inner'},
        el('div',{class:'rv'},
          el('div',{html:iniLockup(46),style:'margin-bottom:30px'}),
          el('div',{class:'eyebrow'},'Research · Innovation · Education'),
          el('h1',{html:'Global Spinal Arthroplasty Study Group<span class="thin">The GSASG Registry for motion-preserving spine surgery</span>'}),
          el('div',{class:'rule'}),
          el('div',{class:'cta'},
            el('button',{class:'go',type:'button',onclick:()=>go(homeScreen())},'Enter the registry'),
            el('button',{class:'alt',type:'button',onclick:()=>go('new')},'See the construct builder')),
          el('div',{class:'foot'},'Working prototype · synthetic data · '+CASES.length+' cases across '+SITES.length+' sites')),
        el('div',{class:'rv spinefig',html:heroSpine()}))),

    /* ---------- the problem ---------- */
    el('div',{class:'band'},
      el('div',{class:'rv'},
        el('h2',{},'Filling the clear evidence gap'),
        el('div',{class:'nums'},
          el('div',{class:'num'},
            el('div',{class:'n'}, el('span',{'data-count':'1.1','data-suffix':'M'},'0')),
            el('div',{class:'t',html:'spine procedures a year in the US, and 73% of them are fusions. <b>Disc replacement is only 3.2% of cervical cases</b> in the American Spine Registry.'})),
          el('div',{class:'num warnb'},
            el('div',{class:'n'}, el('span',{'data-count':'25.5','data-suffix':'%'},'0%')),
            el('div',{class:'n2'},'vs 7.2%'),
            el('div',{class:'t',html:'cumulative rate of further surgery at 10 years in the cervical spine: <b>25.5% after fusion against 7.2% after disc replacement</b> in a randomized trial.'})),
          el('div',{class:'num critb'},
            el('div',{class:'n'}, el('span',{'data-count':'0'},'0')),
            el('div',{class:'t',html:'registries anywhere that can represent a <b>hybrid construct</b> — disc replacement beside a fusion, or a disc and a facet replacement at the same level.'}))))),

    /* ---------- what the registry analyzes ---------- */
    el('div',{class:'band alt'},
      el('div',{class:'bandin rv'},
        el('h2',{},'This registry analyzes:'),
        el('div',{class:'alist'}, analyzes.map(([ic,h,p])=>
          el('div',{class:'a'},
            el('div',{class:'ic',html:ic}),
            el('div',{}, el('h4',{},h), el('p',{},p))))))),

    /* ---------- guided tour ---------- */
    el('div',{class:'band alt'},
      el('div',{class:'bandin rv'},
        el('h2',{},'Explore the registry'),
        el('div',{class:'feat'},
          [[ICON.plus,'Enroll a case','Put a C5–C6 disc replacement next to a C6–C7 fusion and watch the registry classify the construct, count the preserved motion segments and flag the adjacent levels.','new'],
           [ICON.xray,'Alignment & motion','A lateral film drawn from the patient’s recorded angles. Lordosis, T1 slope, SVA and PI–LL are measured from the geometry, and ROM comes from the difference between the flexion and extension films.','cases'],
           [ICON.dash,'Motion & outcome','The dose-response analysis: among patients who had motion-preserving surgery, did those who kept their motion do better? The comparison stays within one treatment arm, which sidesteps selection bias.','dose'],
           [ICON.survey,'Study planner','How many constructs are needed, how long enrollment takes, and when the answer arrives.','planner'],
          ].map(([ic,h,p,target])=>
            el('div',{class:'f',style:'cursor:pointer',onclick:()=>{
              if(target==='cases'){ const c=CASES.find(x=>x.region==='Cervical'&&x.construct.mobile>0&&Object.keys(x.radio).length>3);
                if(c){ openCase(c.id); setTimeout(()=>{const n=document.getElementById('s_align'); if(n) n.scrollIntoView({behavior:'smooth'});},260); return; } }
              go(target);
            }},
              el('div',{class:'ic',html:ic}),
              el('h4',{},h),
              el('p',{},p),
              el('div',{style:'margin-top:11px;font-size:12.5px;font-weight:600;color:var(--s1)'},'Open →')))))),

    /* ---------- prototype status ---------- */
    el('div',{class:'band'},
      el('div',{class:'rv'},
        el('h2',{},'Prototype status'),
        el('div',{class:'grid g2',style:'margin-top:22px'},
          el('div',{class:'pcard'},
            el('h4',{},'Built and working'),
            el('div',{class:'dlist'},
              ['Construct-level data model: each operated level keeps its own treatment, implant and UDI',
               'Endpoint definitions and the analysis each one needs',
               'Radiographic engine: alignment, range of motion and center of rotation measured from vertebral geometry',
               'Governance design: IRB route, consent, data ownership, publication policy and sponsor firewall',
               'Operations: capture windows, data queries, audit trail and external linkage'
              ].map(t=>el('div',{}, el('span',{style:'color:var(--s1)'},'✓ '), t)))),
          el('div',{class:'pcard'},
            el('h4',{},'Before real patients'),
            el('div',{class:'dlist'},
              ['All 112 patients are synthetic, and outcomes are generated to show the analysis',
               'Risk calculator coefficients follow published findings and still need fitting to registry data',
               'A secure backend with logins and hosting approved for patient data',
               'IRB approval, consent forms and the study protocol'
              ].map(t=>el('div',{}, el('span',{style:'color:var(--s4)'},'○ '), t))))))),

    /* ---------- the close ---------- */
    el('div',{class:'close'},
      el('div',{class:'rv'},
        el('div',{html:iniLockup(40),style:'justify-content:center;display:flex'}),
        el('div',{class:'cta'},
          el('button',{class:'go',type:'button',onclick:()=>go(homeScreen())},'Enter the registry'),
          el('button',{class:'alt',type:'button',onclick:()=>go('model')},'Data model & governance'))))
  );
  node.classList.add('rv-on');
  setTimeout(()=>revealIn(node),30);
  return node;
}

